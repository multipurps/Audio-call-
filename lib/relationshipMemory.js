// Relationship memory per (owner, person): how many real conversations they have had,
// when the last one was, a short rolling summary, open threads and how the person talks.
//
// It is written when a call summary is saved (lib/callSession.js) and read by the call
// planner (lib/callPlans.js) and by the assistant service (pipecat-service/app/call_context.py).
// What goes in: the call's own summary, which is built from the transcript. What never goes
// in: the owner's private chat, diagnostics, retry commands, or anything from a call that
// did not connect. Every function tolerates sql/049 not being applied yet.

export const TABLE = 'relationship_memory';
const MAX_SUMMARY = 900;
const MAX_THREADS = 6;
const MAX_THREAD_CHARS = 140;

// Owner-side or provider text that must never be remembered or spoken to a recipient.
// Mirrors the assistant service (call_state.py is_diagnostic_text).
const DIAGNOSTIC = /couldn'?t connect|did not connect|never rang|link it in profile|reconnect|not connected|session expired|relay|wacalls|mp-relay|provider|check that they have|no summary|call was never answered|not on whatsapp|isn'?t on whatsapp/i;
// "try again" and friends are commands to the app, never a topic.
const RETRY = /^\W*(?:please\s+)?(?:(?:try|call|ring|dial|redial|do it|go)(?:\s+(?:it|him|her|them|that|again|back))*\s*(?:again|back)?|retry|try once more|one more (?:try|time)|again)\W*$/i;
const LONG_DIGITS = /\d(?:[ -]?\d){8,}/;
const SECRETISH = /\b(?:password|passcode|otp|pin|cvv|verification code)\b/i;

export const isMissingTable = (error) => {
  const text = `${error?.code || ''} ${error?.message || ''}`;
  return /42P01|PGRST205|PGRST204|does not exist|schema cache|could not find the table/i.test(text);
};

const digitsOf = (value) => String(value || '').replace(/\D/g, '');

/** 'c:<contact id>' for a saved contact, else 'n:<digits>' for a usable number, else null. */
export function personKey({ contactId, toNumber } = {}) {
  if (contactId) return `c:${contactId}`;
  const digits = digitsOf(toNumber);
  return digits.length >= 7 ? `n:${digits}` : null;
}

function cleanLine(text, max) {
  const t = String(text || '').replace(/\s+/g, ' ').trim();
  if (!t || DIAGNOSTIC.test(t) || RETRY.test(t) || LONG_DIGITS.test(t) || SECRETISH.test(t)) return '';
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

/**
 * Did the owner and this person actually talk? The call must have been answered and finished,
 * and a real person must have spoken. A call that failed, rang out or never connected is not
 * a conversation, however long the record of it is.
 */
export function isCompletedConversation(call, transcript = []) {
  if (!call || call.status !== 'completed') return false;
  const answered = Boolean(call.answered_at) || Number(call.duration_seconds) > 0;
  const theySpoke = (Array.isArray(transcript) ? transcript : []).some((t) => {
    const mine = t?.speaker === 'ai' || t?.speaker === 'assistant' || t?.role === 'assistant';
    return !mine && String(t?.content || t?.text || '').trim().length > 0;
  });
  return answered && theySpoke;
}

/** The pure merge: previous row (or null) + this call's summary -> the next row's fields. */
export function mergeRelationship(prev, { summaryText, summaryJson = {}, callId, callAt, tone, language }) {
  const previous = prev || {};
  const newest = cleanLine(summaryText, 300);
  const older = String(previous.summary || '').split(' | ').map((s) => s.trim()).filter(Boolean);
  const summary = [newest, ...older].filter(Boolean).reduce((acc, part) => {
    const next = acc ? `${acc} | ${part}` : part;
    return next.length <= MAX_SUMMARY ? next : acc;
  }, '');

  const fresh = [...(summaryJson.unresolved || []), ...(summaryJson.followups || []), ...(summaryJson.commitments || [])]
    .map((t) => cleanLine(t, MAX_THREAD_CHARS)).filter(Boolean);
  const seen = new Set();
  const open_threads = [...fresh, ...(Array.isArray(previous.open_threads) ? previous.open_threads : [])]
    .filter((t) => { const k = String(t).toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, MAX_THREADS);

  const okTone = ['casual', 'formal', 'mixed'].includes(tone) ? tone : (previous.tone || null);
  const okLang = /^[a-z]{2,3}$/i.test(String(language || '')) ? String(language).toLowerCase() : (previous.language || null);
  return {
    completed_calls: Number(previous.completed_calls || 0) + 1,
    last_call_at: callAt || new Date().toISOString(),
    last_call_id: callId || null,
    summary,
    open_threads,
    tone: okTone,
    language: okLang,
  };
}

/** Read one person's row. Never throws; null means "no memory" or "table not there". */
export async function loadRelationship(db, userId, { contactId, toNumber } = {}) {
  const keys = [personKey({ contactId }), personKey({ toNumber })].filter(Boolean);
  if (!db || !userId || !keys.length) return null;
  try {
    const { data, error } = await db.from(TABLE).select('*').eq('user_id', userId).in('person_key', keys);
    if (error) { if (!isMissingTable(error)) console.error('relationshipMemory: read failed', error.message); return null; }
    const rows = (data || []).filter((r) => r.user_id === userId);
    // A contact row wins; a number-only row is the fallback (the person was called before being saved).
    return rows.find((r) => r.person_key === keys[0]) || rows[0] || null;
  } catch (err) {
    console.error('relationshipMemory: read error', err?.message || err);
    return null;
  }
}

/**
 * Record one finished call. Only a real conversation counts. Idempotent per call id: the same
 * call summarised twice does not count twice. Returns { status } and never throws.
 */
export async function recordCompletedCall(db, call, { summaryText, summaryJson, transcript, contactId, tone, language } = {}) {
  try {
    if (!db || !call?.user_id) return { status: 'skipped', reason: 'no-owner' };
    if (!isCompletedConversation(call, transcript)) return { status: 'skipped', reason: 'not-a-conversation' };
    const key = personKey({ contactId: contactId || call.contact_id, toNumber: call.to_number });
    if (!key) return { status: 'skipped', reason: 'no-person' };
    const { data: prevRows, error: readError } = await db.from(TABLE).select('*').eq('user_id', call.user_id).eq('person_key', key).limit(1);
    if (readError) return isMissingTable(readError) ? { status: 'skipped', reason: 'no-table' } : { status: 'error', error: readError.message };
    const prev = (prevRows || [])[0] || null;
    if (prev && prev.last_call_id && prev.last_call_id === call.id) return { status: 'skipped', reason: 'already-counted' };
    const next = mergeRelationship(prev, { summaryText, summaryJson, callId: call.id, callAt: call.answered_at || call.created_at, tone, language });
    const row = { user_id: call.user_id, person_key: key, contact_id: contactId || call.contact_id || null, to_number: call.to_number || null, ...next, updated_at: new Date().toISOString() };
    const { error } = await db.from(TABLE).upsert(row, { onConflict: 'user_id,person_key' });
    if (error) return isMissingTable(error) ? { status: 'skipped', reason: 'no-table' } : { status: 'error', error: error.message };
    return { status: 'saved', completed_calls: next.completed_calls };
  } catch (err) {
    return { status: 'error', error: String(err?.message || err).slice(0, 200) };
  }
}

/** Owner-facing line for the call plan: tells the planner the person is already known. */
export function planFamiliarityHint(rel, label = 'this person') {
  const n = Number(rel?.completed_calls || 0);
  if (n < 1) return '';
  const tone = rel.tone === 'casual' ? 'a relaxed' : rel.tone === 'formal' ? 'a polite, formal' : 'an easy';
  const threads = (rel.open_threads || []).slice(0, 2).join('; ');
  return [
    `${label} is someone the owner has already spoken with (${n} earlier completed call${n === 1 ? '' : 's'}). This is a continuation, ${tone} check-in, not a first call: never describe it as an introduction or a first contact.`,
    threads ? `Open threads that may matter: ${threads}.` : '',
  ].filter(Boolean).join(' ');
}

/**
 * Familiarity for planning and context: the stored row, or, when sql/049 is not applied yet (or
 * nothing was recorded), the owner's own call history. Only a COMPLETED call with a finished
 * transcript summary counts; a failed, unanswered or never-connected call does not.
 */
export async function loadFamiliarity(db, userId, { contactId, toNumber } = {}) {
  const rel = await loadRelationship(db, userId, { contactId, toNumber });
  if (rel && Number(rel.completed_calls) > 0) return rel;
  if (!db || !userId || !(contactId || digitsOf(toNumber).length >= 7)) return null;
  try {
    let q = db.from('calls').select('id, user_id, outcome_summary, created_at').eq('user_id', userId)
      .eq('status', 'completed').eq('summary_status', 'completed').not('outcome_summary', 'is', null)
      .order('created_at', { ascending: false }).limit(3);
    q = contactId ? q.eq('contact_id', contactId) : q.eq('to_number', toNumber);
    const { data, error } = await q;
    if (error) return null;
    const rows = (data || []).filter((r) => r.user_id === userId && cleanLine(r.outcome_summary, 300));
    if (!rows.length) return null;
    return { completed_calls: rows.length, last_call_at: rows[0].created_at, summary: cleanLine(rows[0].outcome_summary, 300), open_threads: [], tone: null, language: null, fromHistory: true };
  } catch {
    return null;
  }
}

/** First words of the owner-facing plan for a chat command: "I'll call Bowale" or, for someone already known, a continuation. */
export function planLead(rel, label) {
  if (Number(rel?.completed_calls || 0) < 1) return `I'll call ${label}.`;
  const kind = rel.tone === 'casual' ? 'your usual relaxed check-in' : rel.tone === 'formal' ? 'your usual polite check-in' : 'a check-in with someone you already know';
  return `I'll call ${label}: ${kind}, picking up where you left off, not a first call.`;
}
