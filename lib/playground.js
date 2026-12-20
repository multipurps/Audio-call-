// Billing starts only when the avatar / Live Swap is actually CONNECTED (op 'connected'), so a failed start costs nothing.
// Playground: your avatar or Live Swap with no call. It still costs what a video call costs (2 credits a
// minute), because the LLM, the avatar and Live Swap all use tokens. It is billed through the same `calls`
// row trigger as every call (sql/046): the row's duration_seconds is set from SERVER time, never the client's.
import { minutesLeft, minutesGate } from './billing.js';

export const PLAYGROUND_MAX_SECONDS = 10 * 60;
export const PLAYGROUND_MIN_CREDITS = 2; // the first minute is charged when it starts

// POST /api/assistant?action=playground  body: { op: 'start', kind } | { op: 'connected'|'tick'|'end', id }
export async function playgroundRoute(req, res, supabase, userId, { now = () => Date.now() } = {}) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const body = req.body || {};
  try {
    if (body.op === 'start') {
      const left = await minutesLeft(supabase, userId);
      const gate = minutesGate(left);
      if (!gate.ok) return res.status(gate.status).json({ error: gate.error, code: gate.code });
      if (left.remaining < PLAYGROUND_MIN_CREDITS) {
        return res.status(402).json({ error: 'Playground needs at least 2 credits (video costs 2 credits a minute). Add credits to continue.', code: 'no-minutes' });
      }
      const kind = body.kind === 'swap' ? 'swap' : 'avatar';
      const { data, error } = await supabase.from('calls').insert({
        user_id: userId, platform: 'playground', to_number: 'playground',
        objective: kind === 'swap' ? 'Playground: Live Swap' : 'Playground: avatar',
        status: 'in_progress', is_video: true, transcript: [],
        duration_seconds: 0, // nothing is charged until it connects
      }).select('id').single();
      if (error) throw error;
      const after = await minutesLeft(supabase, userId);
      return res.status(200).json({ id: data.id, remaining: after ? after.remaining : null });
    }
    if (body.op === 'connected' || body.op === 'tick' || body.op === 'end') {
      const id = String(body.id || '');
      if (!/^[0-9a-f-]{36}$/i.test(id)) return res.status(400).json({ error: 'id required' });
      const { data: row, error: e1 } = await supabase.from('calls').select('id, created_at, answered_at, status, duration_seconds')
        .eq('id', id).eq('user_id', userId).eq('platform', 'playground').maybeSingle();
      if (e1) throw e1;
      if (!row) return res.status(404).json({ error: 'Playground session not found' });
      if (row.status === 'completed') {
        const l0 = await minutesLeft(supabase, userId);
        return res.status(200).json({ ok: true, seconds: 0, remaining: l0 ? l0.remaining : null });
      }
      let secs = 0;
      if (body.op === 'connected' && !row.answered_at) {
        // The clock starts now. The first minute (2 credits) is charged here.
        const { error: e3 } = await supabase.from('calls').update({ answered_at: new Date(now()).toISOString(), duration_seconds: 1 })
          .eq('id', id).eq('user_id', userId);
        if (e3) throw e3;
        secs = 1;
      } else if (!row.answered_at) {
        // Never connected: nothing to charge. Drop the row on end so it does not clutter history.
        if (body.op === 'end') await supabase.from('calls').delete().eq('id', id).eq('user_id', userId);
      } else {
        secs = Math.max(1, Math.min(PLAYGROUND_MAX_SECONDS + 60, Math.ceil((now() - Date.parse(row.answered_at)) / 1000)));
        // Credit cap: the session may not run past what the balance pays
        // for (2 credits/min). Already-billed minutes are part of that
        // budget, so add them back before capping. Hitting the cap ends
        // the session instead of silently overrunning the balance.
        const before = await minutesLeft(supabase, userId);
        let capped = false;
        if (before) {
          const billedCredits = Math.ceil((Number(row.duration_seconds) || 0) / 60) * 2;
          const capSecs = Math.floor(((before.remaining + billedCredits) * 60) / 2);
          if (secs > capSecs) { secs = Math.max(1, capSecs); capped = true; }
        }
        const { error: e2 } = await supabase.from('calls').update({
          duration_seconds: secs, status: (body.op === 'end' || capped) ? 'completed' : 'in_progress',
        }).eq('id', id).eq('user_id', userId);
        if (e2) throw e2;
        if (capped) {
          const left = await minutesLeft(supabase, userId);
          return res.status(200).json({ ok: true, seconds: secs, remaining: left ? left.remaining : null, ended: 'no-credits' });
        }
      }
      const left = await minutesLeft(supabase, userId);
      return res.status(200).json({ ok: true, seconds: secs, remaining: left ? left.remaining : null });
    }
    return res.status(400).json({ error: 'op must be start, tick or end' });
  } catch (err) {
    console.error(`[playground] user=${userId} ${err?.message}`);
    return res.status(500).json({ error: 'Playground could not start. Please try again.' });
  }
}
