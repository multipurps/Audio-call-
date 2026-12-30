// The web app's door to the one Emysa brain (pipecat-service /brain/turn, Luna).
// The web app loads memory and saves the conversation; every decision and the mood engine
// live in the brain. There is no local fallback model on purpose: a second brain would be a
// second personality. When the brain's host is asleep (a free Render service sleeps when idle)
// this wakes it and tells the user plainly, instead of answering with something else.
import { assistantHttpBase } from './callNote.js';

export const BRAIN_WAKING_MESSAGE = 'Emysa is waking up. Give it about a minute, then send that again.';

export function brainConfigured(env = process.env) {
  return Boolean(assistantHttpBase(env) && env.ASSISTANT_BRIDGE_SECRET);
}

/** Start (or confirm) the brain's host. true when it answers inside the budget. */
export async function wakeBrain({ env = process.env, fetchImpl = fetch, budgetMs = 8000 } = {}) {
  const base = assistantHttpBase(env);
  if (!base) return false;
  try {
    const resp = await fetchImpl(`${base}/healthz`, { signal: AbortSignal.timeout(budgetMs) });
    return Boolean(resp?.ok);
  } catch {
    return false;
  }
}

const RETRYABLE = new Set([502, 503, 504, 520, 521, 522, 523, 524]);

/** A phone call served by the Node relay: the call's instructions and history in, Emysa's next words out. */
export async function askBrainCall({ instructions, history, emotionState = null }, opts = {}) {
  const r = await postBrain({ mode: 'call', instructions, history, emotionState }, opts);
  return r.ok ? { ok: true, reply: r.data.reply || '', endCall: Boolean(r.data.endCall), emotionState: r.data.emotionState || null } : r;
}

/** A photo the user shared; the brain answers it. { ok, reply } */
export async function askBrainPhoto({ imageUrl, caption }, opts = {}) {
  const r = await postBrain({ mode: 'photo', imageUrl, caption }, opts);
  return r.ok ? { ok: true, reply: r.data.reply || '' } : r;
}

/**
 * Send one chat turn to the brain.
 * Returns { ok:true, intent, emotionState, model, ms } or { ok:false, waking, status, error }.
 */
async function postBrain(body, { env = process.env, fetchImpl = fetch, timeoutMs = 24000 } = {}) {
  const base = assistantHttpBase(env);
  const secret = env.ASSISTANT_BRIDGE_SECRET;
  if (!base || !secret) return { ok: false, waking: false, status: 503, error: 'The Emysa brain is not set up (ASSISTANT_BRIDGE_SECRET / PUBLIC_ASSISTANT_WS_URL missing).' };
  try {
    const resp = await fetchImpl(`${base}/brain/turn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secret}` },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (resp.ok) return { ok: true, data: await resp.json() };
    // A sleeping Render service answers 502/503 from its proxy while it boots; our own errors carry JSON.
    const ours = await resp.json().catch(() => null);
    return { ok: false, waking: RETRYABLE.has(resp.status) && !ours?.error, status: resp.status, error: `brain answered ${resp.status}` };
  } catch (err) {
    // No answer inside the budget: it is most likely still booting.
    wakeBrain({ env, fetchImpl, budgetMs: 4000 }).catch(() => {});
    return { ok: false, waking: true, status: 504, error: String(err?.message || err).slice(0, 160) };
  }
}

/** Returns { ok:true, intent, emotionState, model, ms } or { ok:false, waking, status, error }. */
export async function askBrain(turn, opts = {}) {
  const started = Date.now();
  const r = await postBrain(turn, opts);
  if (!r.ok) return r;
  return { ok: true, intent: r.data.intent || {}, emotionState: r.data.emotionState || null, model: r.data.model, ms: Date.now() - started };
}
