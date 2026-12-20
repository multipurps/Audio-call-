// Credit reservations (sql/048) so concurrent calls cannot collectively
// overrun the balance: each call caps against balance minus what other
// live calls have already reserved. Missing-table tolerant — until Raven
// runs 048 in Supabase, every function here is a no-op and behaviour is
// exactly the Batch 2 cap-only gate.
import { minutesLeft, minutesGate, callCapSeconds, creditsPerMinute } from './billing.js';

const isMissingTable = (error) => /credit_reservations|does not exist|schema cache/i.test(String(error?.message || error || ''));

export async function activeReservedMinutes(supabase, userId, now = new Date()) {
  try {
  const { data, error } = await supabase.from('credit_reservations')
    .select('minutes_reserved,expires_at')
    .eq('user_id', userId)
    .is('released_at', null)
    .gt('expires_at', now.toISOString());
  if (error) return isMissingTable(error) ? 0 : null; // null = unknown
  return (Array.isArray(data) ? data : []).reduce((sum, r) => sum + (Number(r.minutes_reserved) || 0), 0);
  } catch { return null; }
}

// Gate + reserve in one step. Returns the minutesGate shape plus
// { reservationId, reservedMinutes } (null/0 when 048 is not applied).
export async function reserveCallCredits(supabase, userId, { isVideo = false } = {}) {
  const left = await minutesLeft(supabase, userId);
  const gate = minutesGate(left, { isVideo });
  if (!gate.ok) return { ...gate, reservationId: null, reservedMinutes: 0 };

  const reserved = await activeReservedMinutes(supabase, userId);
  if (reserved === null || reserved === 0 && left.remaining <= 0) {
    // Unknown reservation state: fall back to the plain gate, never block
    // a paying user on bookkeeping.
    if (reserved === null) return { ...gate, reservationId: null, reservedMinutes: 0 };
  }
  const effective = { ...left, remaining: Math.max(0, left.remaining - (reserved || 0)) };
  const effGate = minutesGate(effective, { isVideo });
  if (!effGate.ok) {
    return { ...effGate, error: 'Your other live call is using your remaining minutes. End it or add time to start another.', reservationId: null, reservedMinutes: 0 };
  }
  const reserveMinutes = Math.ceil((effGate.maxDurationSeconds / 60) * creditsPerMinute(isVideo));
  let data = null; let error = null;
  try {
    ({ data, error } = await supabase.from('credit_reservations')
      .insert({ user_id: userId, minutes_reserved: reserveMinutes })
      .select('id')
      .single());
  } catch (err) { error = err; }
  if (error || !data?.id) {
    // 048 not applied yet (or insert hiccup): cap-only behaviour, no error.
    return { ...effGate, reservationId: null, reservedMinutes: 0 };
  }
  // Optimistic-concurrency check: if a parallel placement slipped in and
  // total reservations now exceed the balance, back out and refuse. Both
  // racers seeing an overrun and refusing is safe; neither overrunning is
  // the invariant that matters.
  const total = await activeReservedMinutes(supabase, userId);
  if (total !== null && total > left.remaining) {
    await supabase.from('credit_reservations').delete().eq('id', data.id);
    return { ok: false, status: 402, code: 'minutes-reserved', error: 'Your other live call is using your remaining minutes. End it or add time to start another.', reservationId: null, reservedMinutes: 0 };
  }
  return { ...effGate, reservationId: data.id, reservedMinutes: reserveMinutes };
}

export async function linkReservationToCall(supabase, reservationId, callId) {
  if (!reservationId || !callId) return;
  try {
    await supabase.from('credit_reservations').update({ call_id: callId }).eq('id', reservationId);
  } catch { /* bookkeeping only */ }
}

// Release at call end so unused reserved minutes free up immediately
// instead of waiting for the 35-minute expiry. Actual talk time is charged
// by the existing idempotent delta path, untouched here.
export async function releaseCallReservation(supabase, { userId = null, callId = null } = {}) {
  try {
    const nowIso = new Date().toISOString();
    if (callId) {
      const { data } = await supabase.from('credit_reservations')
        .update({ released_at: nowIso })
        .eq('call_id', callId)
        .is('released_at', null)
        .select('id');
      if (data?.length) return true;
    }
    if (userId) {
      // Unlinked reservation (placement paths that never learn the call
      // id): release the oldest active one for this user.
      const { data: rows } = await supabase.from('credit_reservations')
        .select('id')
        .eq('user_id', userId)
        .is('released_at', null)
        .is('call_id', null)
        .order('created_at', { ascending: true })
        .limit(1);
      if (rows?.[0]) {
        await supabase.from('credit_reservations').update({ released_at: nowIso }).eq('id', rows[0].id);
        return true;
      }
    }
  } catch { /* missing table / bookkeeping: expiry is the backstop */ }
  return false;
}

export { callCapSeconds };
