import { confirmCallPlan, saveCallPlan } from '../lib/callPlans.js';
import { reserveCallCredits, linkReservationToCall } from '../lib/creditReservation.js';
import { guardRateLimit } from '../lib/rateLimit.js';
import { getServiceClient, getAuthedUserId } from '../lib/supabaseAdmin.js';
import { endCallRow } from '../lib/callHangup.js';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { fabricRequest, lamlRequest, signalwireConfigured } from '../lib/telephony.js';
import { resolveVoiceChoice, agentIsOn } from '../lib/voiceChoice.js';
import { createChatCompletion, hasConfiguredLlm } from '../lib/llmClient.js';
import { resolvePersonSession } from '../lib/personSession.js';
import { normalizePhone } from '../lib/phoneNumbers.js';
import { callSessionId } from '../lib/callNote.js';
import { wakeServices } from '../lib/phoneCalls.js';
import { maybeGenerateCallSummary, waitForCallSummary, recoverMissingSummaries } from '../lib/callSession.js';
import {
  availableChannels, checkVerification, getPhoneLine, isApproved, publicLine,
  removeLine, rentNumber, rentSettings, searchNumbers, startVerification, submitVerificationCode, resendVerification,
} from '../lib/phoneLines.js';

// Temporary, read-only check of what this SignalWire account allows for browser calling. Open only with the
// SW_DIAG_TOKEN secret; never prints a token or key. Remove once live calling is confirmed.
async function signalwireDiag(req, res) {
  const want = String(process.env.SW_DIAG_TOKEN || '');
  const got = String(req.query?.k || '');
  const a = Buffer.from(want), b = Buffer.from(got);
  if (!want || a.length !== b.length || !timingSafeEqual(a, b)) return res.status(404).json({ error: 'Not found' });
  if (req.query?.usage) {
    const db = getServiceClient();
    const { data: usage } = await db.from('user_usage').select('*');
    const { data: list } = await db.auth.admin.listUsers({ perPage: 50 });
    const emails = new Map((list?.users || []).map((u) => [u.id, u.email]));
    const { data: purchases } = await db.from('minute_purchases').select('user_id,status,minutes,plan_months,pack_id,created_at,checkout_id').order('created_at', { ascending: false }).limit(12);
    return res.status(200).json({ now: new Date().toISOString(), usage: (usage || []).map((u) => ({ email: emails.get(u.user_id), ...u, user_id: undefined })), purchases: (purchases || []).map((p) => ({ email: emails.get(p.user_id), ...p, user_id: undefined })) });
  }
  if (!signalwireConfigured()) return res.status(200).json({ error: 'SignalWire is not configured' });
  const brief = (r) => ({ status: r.status, ok: r.ok, keys: Object.keys(r.data || {}).slice(0, 12), error: r.ok ? undefined : JSON.stringify(r.data).slice(0, 300) });
  const out = {};
  if (req.query?.callId) {
    const db = getServiceClient();
    const { data: row } = await db.from('calls').select('id,status,outcome_summary,twilio_call_sid,duration_seconds,created_at,ended_at,direction,objective').eq('id', String(req.query.callId)).maybeSingle();
    out.call = row ? { ...row, objective: String(row.objective || '').slice(0, 60) } : null;
    if (row?.twilio_call_sid) {
      try {
        const sw = await lamlRequest(`Calls/${encodeURIComponent(row.twilio_call_sid)}.json`);
        out.signalwire = { status: sw.status, answered_by: sw.answered_by, duration: sw.duration, start_time: sw.start_time, end_time: sw.end_time, direction: sw.direction, price: sw.price, sip_response_code: sw.sip_response_code, parent: sw.parent_call_sid };
      } catch (err) { out.signalwire = { error: err.message, statusCode: err.statusCode }; }
    }
    return res.status(200).json(out);
  }
  if (req.query?.relayCheck) {
    const raw = process.env.RELAY_WS_URL || '';
    let u = null; try { u = new URL(raw); } catch { /* not a URL */ }
    const info = { set: Boolean(raw), protocol: u?.protocol, host: u?.host, path: u?.pathname, hasQuery: Boolean(u?.search) };
    if (u) {
      const httpUrl = `https://${u.host}/`;
      const t0 = Date.now();
      try { const r = await fetch(httpUrl, { signal: AbortSignal.timeout(25_000) }); info.http = { status: r.status, ms: Date.now() - t0 }; }
      catch (err) { info.http = { error: err.message, ms: Date.now() - t0 }; }
      const t1 = Date.now();
      info.ws = await new Promise((resolve) => {
        let done = false; const finish = (v) => { if (!done) { done = true; resolve({ ...v, ms: Date.now() - t1 }); } };
        try {
          const ws = new WebSocket(raw);
          const timer = setTimeout(() => { try { ws.close(); } catch { /* */ } finish({ result: 'timeout' }); }, 20_000);
          ws.onopen = () => { clearTimeout(timer); try { ws.close(); } catch { /* */ } finish({ result: 'open' }); };
          ws.onerror = (e) => { clearTimeout(timer); finish({ result: 'error', message: String(e?.message || e?.error?.message || '').slice(0, 120) }); };
          ws.onclose = (e) => finish({ result: 'closed', code: e.code });
        } catch (err) { finish({ result: 'throw', message: err.message }); }
      });
    }
    return res.status(200).json(info);
  }
  if (req.query?.latest) {
    const db = getServiceClient();
    const { data } = await db.from('calls').select('id,status,outcome_summary,twilio_call_sid,duration_seconds,created_at').order('created_at', { ascending: false }).limit(3);
    return res.status(200).json({ latest: data });
  }
  const sat = await fabricRequest('subscribers/tokens', { method: 'POST', body: { reference: 'emysa-probe' } });
  out.subscriberToken = { ...brief(sat), hasToken: Boolean(sat.data?.token) };
  const resources = await fabricRequest('resources?page_size=10');
  out.resources = { ...brief(resources), count: (resources.data?.data || []).length, types: [...new Set((resources.data?.data || []).map((x) => x.type))] };
  const addresses = await fabricRequest('addresses?page_size=10');
  out.addresses = { ...brief(addresses), count: (addresses.data?.data || []).length };
  const subs = await fabricRequest('subscribers?page_size=5');
  out.subscribers = { ...brief(subs), count: (subs.data?.data || []).length };
  return res.status(200).json(out);
}

export default async function handler(req, res) {
  if ((req.query?.action) === 'sw-diag') return signalwireDiag(req, res);
  const supabase = getServiceClient();
  const userId = await getAuthedUserId(req, supabase);
  if (!userId) return res.status(401).json({ error: 'Not signed in' });

  const action = req.query?.action || req.body?.action;

  // Abuse brake on call placement / number actions. Polling, hangup, mute
  // and monitor-token (listen-in) are deliberately not limited.
  const RATE_BUCKET = {
    create: 'call-place', 'app-call-start': 'call-place', 'app-call-brief': 'ai-media',
    summarize: 'ai-media', 'line-verify-start': 'link-start', 'line-verify-resend': 'link-start',
    'line-rent-buy': 'link-start',
  }[action];
  if (RATE_BUCKET && !guardRateLimit(res, userId, RATE_BUCKET)) return;

  switch (action) {
    // Legacy endpoint must not bypass script confirmation.
    case 'create': return confirmCallPlan(req, res, supabase, userId);
    case 'hangup': return hangupCall(req, res, supabase, userId);
    case 'mute': return muteCall(req, res, supabase, userId);
    case 'list': return listCalls(req, res, supabase, userId);
    case 'delete': return deleteCalls(req, res, supabase, userId);
    case 'get': return getCall(req, res, supabase, userId);
    case 'monitor-token': return monitorToken(req, res, supabase, userId);
    case 'warm': await wakeServices(); return res.status(200).json({ ok: true }); // start the sleeping call services early
    case 'app-call-start': return appCallStart(req, res, supabase, userId);
    case 'recover-summaries': return recoverSummaries(req, res, supabase, userId);
    case 'app-call-brief': return appCallBrief(req, res, supabase, userId);
    case 'summarize': return summarizeCall(req, res, supabase, userId);
    // Phone line (Twilio): bring your own number, or rent one.
    case 'line-get': case 'line-verify-start': case 'line-verify-code': case 'line-verify-resend': case 'line-verify-status':
    case 'line-rent-search': case 'line-rent-buy': case 'line-remove':
      return lineAction(action, req, res, supabase, userId);
    default: return res.status(400).json({ error: 'Unknown or missing action' });
  }
}

// Live audio monitoring: mints a short-lived, per-call HMAC token the browser
// presents to the assistant service's /monitor websocket to hear BOTH sides
// of the call (the person's speech + Emysa's TTS) in real time. The token is
// bound to this call's bridge session and this user — a leaked token cannot
// listen to another call. The bridge secret itself never leaves the server.
//
// The same token shape is verified by pipecat-service/app/monitor.py:
// HMAC-SHA256(secret, "monitor:{sessionId}:{userId}:{exp}") as
// "{exp}.{userId}.{hexsig}".
// The in-app call is the user briefing their own assistant by voice, so they do
// not have to type a long brief. Emysa takes it down; when the call ends the app
// turns it into a call plan the user confirms (see appCallBrief).
function briefingInstructions(contactNames) {
  const contacts = contactNames.length ? ` Contacts you can call for them: ${contactNames.join(', ')}.` : '';
  return 'This is a live voice conversation directly with the person you work for, inside their app. You are Emysa, their assistant. '
    + 'They are briefing you so you can make a call on their behalf, because they cannot type it all or will not be available. '
    + 'Listen and take it down: who to call, what to say or achieve, the key facts, names and numbers, the tone to use, and whether the call should happen now or at a specific time. '
    + 'If something essential is missing (especially who to call), ask one short question. When it is clear, read back a short brief and ask them to confirm. '
    + 'Tell them you will prepare the call for them to confirm; never say a call has been placed. Keep every reply short and natural. '
    + 'There is nobody else on this call to speak to or to represent.' + contacts;
}

function matchContact(contacts, name) {
  const wanted = String(name || '').trim().toLowerCase();
  if (!wanted) return null;
  const exact = contacts.filter((c) => String(c.name || '').trim().toLowerCase() === wanted);
  if (exact.length === 1) return exact[0];
  if (exact.length > 1) return null;
  const partial = contacts.filter((c) => {
    const n = String(c.name || '').trim().toLowerCase();
    return n && (n.includes(wanted) || wanted.includes(n));
  });
  return partial.length === 1 ? partial[0] : null;
}

// Turns a finished briefing call into a PENDING call plan in the person's chat
// with that contact. Nothing is dialed: the user still taps Call Now, the same
// confirmation every call needs. Idempotent per briefing.
async function appCallBrief(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const callId = req.body?.callId;
  if (typeof callId !== 'string' || !/^[0-9a-f-]{36}$/i.test(callId)) return res.status(400).json({ error: 'callId required' });
  const { data: call } = await supabase.from('calls').select('id, user_id, platform, transcript, summary_json').eq('id', callId).eq('user_id', userId).maybeSingle();
  if (!call || call.platform !== 'app') return res.status(404).json({ error: 'Call not found' });
  if (call.summary_json?.briefPlanId) return res.status(200).json({ status: 'already-prepared', sessionId: call.summary_json.briefSessionId || null });

  const turns = (Array.isArray(call.transcript) ? call.transcript : [])
    .map((t) => ({ who: (t?.speaker === 'user' || t?.role === 'user') ? 'User' : 'Emysa', text: String(t?.content || t?.text || '').trim() }))
    .filter((t) => t.text);
  if (!turns.some((t) => t.who === 'User')) return res.status(200).json({ status: 'nothing-to-do' });
  if (!hasConfiguredLlm(process.env)) return res.status(503).json({ error: 'The assistant is not configured yet. No call was prepared.' });

  const llm = await createChatCompletion({
    temperature: 0.1,
    max_tokens: 700,
    messages: [
      { role: 'system', content: 'You read a voice conversation in which a user briefs their assistant Emysa to make a phone call for them. Return ONLY JSON: {"ready": boolean, "contactName": string|null, "instructions": string, "summary": string, "when": string|null}. "ready" is true only if the user clearly wants a call made and named who to call. "contactName" is exactly who they said to call. "instructions" is everything Emysa must say or achieve on that call, written as direct instructions with every fact, name, number and the tone, nothing invented. "summary" is one or two short first-person sentences ("I will ...") describing the call. "when" is the time the user asked for, in their words, or null for now.' },
      { role: 'user', content: turns.map((t) => `${t.who}: ${t.text}`).join('\n').slice(0, 12000) },
    ],
  });
  if (!llm.ok) return res.status(502).json({ error: 'Could not read the briefing. No call was prepared.' });
  let brief = null;
  try {
    const raw = llm.data?.choices?.[0]?.message?.content || '';
    brief = JSON.parse(raw.replace(/^```(?:json)?|```$/gim, '').trim());
  } catch { brief = null; }
  if (!brief || brief.ready !== true || !String(brief.instructions || '').trim()) return res.status(200).json({ status: 'no-call-requested' });

  const { data: contacts } = await supabase.from('contacts').select('id, name, phone_number').eq('user_id', userId);
  const contact = matchContact(contacts || [], brief.contactName);
  if (!contact) return res.status(200).json({ status: 'needs-contact', contactName: brief.contactName || null });

  try {
    const label = contact.name;
    const person = await resolvePersonSession(supabase, userId, { sessionId: null, toNumber: normalizePhone(contact.phone_number), contactNumber: null, contactId: contact.id, label });
    const when = typeof brief.when === 'string' && brief.when.trim() ? brief.when.trim().slice(0, 120) : null;
    const instructions = String(brief.instructions).trim().slice(0, 3500);
    const objective = `You are speaking on the user's behalf, in the first person, following the brief below.\n${instructions}`;
    const summary = `${label}: ${String(brief.summary || instructions).trim().slice(0, 400)}${when ? ` (You asked for this ${when}. Scheduled calls are not available yet, so tap Call Now when you are ready.)` : ''}`;
    const reply = await saveCallPlan(supabase, userId, { sessionId: person.sessionId, toNumber: contact.phone_number, contactId: contact.id, objective, script: instructions, summary, label });
    await supabase.from('calls').update({ summary_json: { briefPlanId: reply.call_plan?.id || null, briefSessionId: person.sessionId } }).eq('id', callId).eq('user_id', userId);
    console.log(`appCallBrief: plan prepared call=${callId} plan=${reply.call_plan?.id}`);
    return res.status(200).json({ status: 'prepared', sessionId: person.sessionId, contactName: label, when });
  } catch (err) {
    console.error('appCallBrief: could not save the plan', err?.message);
    return res.status(500).json({ error: 'Could not prepare the call. Nothing was dialed.' });
  }
}

// Called by the app whenever it opens: any finished call that never got its
// summary (or only the generic "Finished the call" line) is filled in now.
async function recoverSummaries(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  try {
    const out = await recoverMissingSummaries(supabase, userId);
    if (out.recovered) console.log(`recoverSummaries: user=${userId} recovered=${out.recovered}`);
    return res.status(200).json(out);
  } catch (err) {
    console.error('recoverSummaries failed', err?.message || err);
    return res.status(200).json({ recovered: 0 });
  }
}


// The in-app Emysa call: a live GPT-Live session (mic open the whole call, the
// model's voice streamed back), the same conversation WhatsApp calls run. The
// service picks the engine and voice from the user's saved choice: GPT-Live
// always, except when the user chose their cloned voice. This only creates the
// call row (so persona, transcript, summary and push work like any call) and
// mints a short-lived token for the browser; the browser never sees the secret.
async function appCallStart(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const gate = await reserveCallCredits(supabase, userId);
  if (!gate.ok) return res.status(gate.status).json({ error: gate.error, code: gate.code });
  const secret = process.env.ASSISTANT_BRIDGE_SECRET;
  let wsBase = (process.env.PUBLIC_ASSISTANT_WS_URL || process.env.ASSISTANT_BRIDGE_URL || '').trim();
  if (!secret) return res.status(501).json({ error: 'Live calls are not set up: ASSISTANT_BRIDGE_SECRET is missing on Vercel', code: 'missing-secret' });
  if (!wsBase) return res.status(501).json({ error: 'Live calls are not set up: PUBLIC_ASSISTANT_WS_URL is missing on Vercel', code: 'missing-url' });
  wsBase = wsBase.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
  if (!/^wss:\/\//i.test(wsBase) && !/^ws:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(wsBase)) {
    return res.status(501).json({ error: 'Live calls need a secure URL: set PUBLIC_ASSISTANT_WS_URL to a wss:// address', code: 'insecure-url' });
  }

  // Link the call to the chat it was started from, so the summary lands in that thread.
  let chatSessionId = null;
  const requested = req.body?.sessionId;
  if (typeof requested === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requested)) {
    const { data: chat } = await supabase.from('chat_sessions').select('id').eq('id', requested).eq('user_id', userId).maybeSingle();
    chatSessionId = chat?.id || null;
  }

  const { data: contactRows } = await supabase.from('contacts').select('name').eq('user_id', userId).limit(60);
  const contactNames = (contactRows || []).map((c) => String(c.name || '').trim()).filter(Boolean);

  const choice = await resolveVoiceChoice(supabase, userId);
  const platformCallId = randomUUID();
  const sessionId = `call-${platformCallId}`;
  const { data: row, error } = await supabase.from('calls').insert({
    user_id: userId,
    platform: 'app',
    platform_call_id: platformCallId,
    to_number: 'Emysa',
    objective: 'Have a live voice conversation with the user.',
    instructions: briefingInstructions(contactNames),
    // Minutes are charged from answered_at (sql/027). Emysa has not joined yet: the service marks the call
    // in_progress and stamps answered_at the moment she does (conversation.note_call_active). A call that
    // never connects therefore ends 'canceled' with no talk time, and costs nothing.
    status: 'ringing',
    session_id: chatSessionId,
    transcript: [],
  }).select('id').single();
  if (error || !row) {
    console.error(`appCallStart: could not create the call row user=${userId} error=${error?.message}`);
    return res.status(500).json({ error: 'Could not start the call' });
  }

  await linkReservationToCall(supabase, gate.reservationId, row.id);
  const engine = (await agentIsOn(supabase, userId)) ? 'agent' : 'gpt-live';
  const exp = Math.floor(Date.now() / 1000) + 600;
  const sig = createHmac('sha256', secret).update(`appcall:${sessionId}:${userId}:${exp}`).digest('hex');
  const token = `${exp}.${userId}.${sig}`;
  const base = wsBase.replace(/\/stream\/?$/, '').replace(/\/+$/, '');
  console.log(`[voice] app call start call=${row.id} engine=${engine} voice=${choice.voiceId} source=${choice.source}`);
  return res.status(200).json({
    callId: row.id,
    sessionId,
    // The Custom voice runs on the Grok agent; a Standard voice runs on GPT-Live.
    engine,
    sampleRate: 16000,
    url: `${base}/app-call/${encodeURIComponent(sessionId)}?token=${encodeURIComponent(token)}`,
  });
}

async function monitorToken(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { callId } = req.body || {};
  if (!callId) return res.status(400).json({ error: 'callId required' });

  const { data: call } = await supabase
    .from('calls')
    .select('*')
    .eq('id', callId)
    .eq('user_id', userId)
    .maybeSingle();
  if (!call) return res.status(404).json({ error: 'Call not found' });
  if (!['queued', 'ringing', 'in_progress'].includes(call.status)) {
    return res.status(409).json({ error: `Call is not live (status: ${call.status})`, code: 'not-live' });
  }
  // Phone calls always run on the call service under the call's own id. Whether the app's server can also place
  // live notes is a separate setting, and must not decide whether you can hear your own call.
  const sessionId = (call.platform === 'phone' || call.platform === 'twilio') ? `call-${call.id}` : callSessionId(call);
  if (!sessionId) {
    console.warn(`monitorToken: no bridge session for call=${callId} platform=${call.platform} hasPlatformCallId=${Boolean(call.platform_call_id)}`);
    const platformLabel = ({ whatsapp: 'WhatsApp', telegram: 'Telegram', signal: 'Signal' })[call.platform];
    const noSessionMsg = call.platform === 'phone' || call.platform === 'twilio'
      ? 'Listen-in is not enabled for phone calls yet'
      : `This call has no live audio session yet${platformLabel ? ` (${platformLabel} has not attached the assistant)` : ''}. Try again in a few seconds.`;
    return res.status(409).json({ error: noSessionMsg, code: 'no-session' });
  }

  const secret = process.env.ASSISTANT_BRIDGE_SECRET;
  let wsBase = (process.env.PUBLIC_ASSISTANT_WS_URL || process.env.ASSISTANT_BRIDGE_URL || '').trim();
  if (!secret) {
    console.error(`monitorToken: ASSISTANT_BRIDGE_SECRET is not set on Vercel call=${callId}`);
    return res.status(501).json({ error: 'Listen-in is not set up: ASSISTANT_BRIDGE_SECRET is missing on Vercel', code: 'missing-secret' });
  }
  if (!wsBase) {
    console.error(`monitorToken: PUBLIC_ASSISTANT_WS_URL is not set call=${callId}`);
    return res.status(501).json({ error: 'Listen-in is not set up: PUBLIC_ASSISTANT_WS_URL is missing on Vercel', code: 'missing-url' });
  }
  // The app is served over HTTPS, so the browser refuses a plain ws:// socket
  // (mixed content) and the monitor would stay silent. Accept https:// as
  // shorthand, and refuse anything that cannot work with a clear reason.
  wsBase = wsBase.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
  if (!/^wss:\/\//i.test(wsBase)) {
    const local = /^ws:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(wsBase);
    if (!local) {
      console.error(`monitorToken: assistant URL is not wss:// call=${callId}`);
      return res.status(501).json({ error: 'Listen-in needs a secure URL: set PUBLIC_ASSISTANT_WS_URL to a wss:// address', code: 'insecure-url' });
    }
  }

  const exp = Math.floor(Date.now() / 1000) + 6 * 3600;
  const sig = createHmac('sha256', secret)
    .update(`monitor:${sessionId}:${userId}:${exp}`)
    .digest('hex');
  const token = `${exp}.${userId}.${sig}`;
  console.log(`monitorToken: issued call=${callId} session=${sessionId}`);
  const base = wsBase.replace(/\/stream\/?$/, '').replace(/\/+$/, '');
  return res.status(200).json({
    token,
    sessionId,
    sampleRate: 16000,
    url: `${base}/monitor/${encodeURIComponent(sessionId)}?token=${encodeURIComponent(token)}`,
  });
}

// On-demand summary for a finished call that has a transcript but no summary
// (generation failed, or never ran). Same shared, idempotent generator as the
// automatic path; returns the real failure reason so it can be shown/fixed.
async function summarizeCall(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { callId } = req.body || {};
  if (!callId) return res.status(400).json({ error: 'callId required' });
  const { data: call } = await supabase
    .from('calls').select('id').eq('id', callId).eq('user_id', userId).maybeSingle();
  if (!call) return res.status(404).json({ error: 'Call not found' });

  let result = await maybeGenerateCallSummary(supabase, callId);
  if (result?.status === 'claimed-elsewhere') {
    result = await waitForCallSummary(supabase, callId, { timeoutMs: 15_000 });
  }
  const { data: fresh } = await supabase
    .from('calls').select('outcome_summary, summary_json, summary_status').eq('id', callId).maybeSingle();
  return res.status(200).json({
    status: result?.status || 'unknown',
    summary: fresh?.outcome_summary || null,
    summary_json: fresh?.summary_json || null,
    summary_status: fresh?.summary_status || null,
    error: result?.error || fresh?.summary_json?.error || null,
  });
}

async function getCall(req, res, supabase, userId) {
  const callId = req.query?.callId || req.body?.callId;
  if (!callId) return res.status(400).json({ error: 'callId required' });
  const { data: call, error } = await supabase
    .from('calls')
    .select('*')
    .eq('id', callId)
    .eq('user_id', userId)
    .maybeSingle();
  if (error) return res.status(500).json({ error: error.message });
  if (!call) return res.status(404).json({ error: 'Call not found' });
  return res.status(200).json({ call });
}


async function hangupCall(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { callId } = req.body || {};
  if (!callId) return res.status(400).json({ error: 'callId required' });

  const { data: call } = await supabase.from('calls').select('*').eq('id', callId).eq('user_id', userId).maybeSingle();
  if (!call) return res.status(404).json({ error: 'Call not found' });

  const result = await endCallRow(supabase, userId, call);
  if (!result.ok) return res.status(result.httpStatus || 502).json({ error: result.error, detail: result.detail });
  return res.status(200).json(result.alreadyEnded ? { ok: true, alreadyEnded: true } : { ok: true });
}

async function muteCall(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { callId, muted } = req.body || {};
  if (!callId || typeof muted !== 'boolean') return res.status(400).json({ error: 'callId and muted required' });

  const { error } = await supabase.from('calls').update({ ai_muted: muted }).eq('id', callId).eq('user_id', userId);
  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ ok: true });
}

// Removes calls (and their transcripts/summaries) from Recent. Scoped to the
// signed-in user; live calls are never deleted out from under the call screen.
async function deleteCalls(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const ids = Array.isArray(req.body?.callIds) ? req.body.callIds.filter((x) => typeof x === 'string' && /^[0-9a-f-]{36}$/i.test(x)).slice(0, 500) : [];
  if (!ids.length) return res.status(400).json({ error: 'callIds required' });
  const { error } = await supabase.from('calls').delete()
    .eq('user_id', userId).in('id', ids).not('status', 'in', '(queued,ringing,in_progress)');
  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ ok: true });
}

async function listCalls(req, res, supabase, userId) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  const { data, error } = await supabase
    .from('calls')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) return res.status(500).json({ error: error.message });

  const contactIds = [...new Set((data || []).map((c) => c.contact_id).filter(Boolean))];
  let namesById = new Map();
  if (contactIds.length) {
    const { data: contacts } = await supabase.from('contacts').select('id,name').in('id', contactIds);
    namesById = new Map((contacts || []).map((c) => [c.id, c.name]));
  }
  const callIds = (data || []).map((c) => c.id);
  let planByCallId = new Map();
  if (callIds.length) {
    const { data: plans } = await supabase.from('call_plans').select('call_id, script, summary').in('call_id', callIds);
    planByCallId = new Map((plans || []).map((p) => [p.call_id, p]));
  }
  const calls = (data || []).map((c) => ({
    ...c,
    contact_name: c.call_kind === 'emysa' ? 'Emysa (callback to you)' : c.contact_id ? namesById.get(c.contact_id) || null : null,
    script: planByCallId.get(c.id)?.script || null,
    summary: planByCallId.get(c.id)?.summary || null,
  }));

  return res.status(200).json({ calls });
}

// Phone line actions. Anyone can set up a line (new accounts are no longer approved by hand), but
// renting a number buys a real Twilio number, so that one action still needs the owner's approval.
async function lineAction(action, req, res, supabase, userId) {
  if (action === 'line-rent-buy' && !(await isApproved(supabase, userId))) {
    return res.status(403).json({ error: 'Renting a number needs the owner\'s approval.' });
  }
  const send = (result) => (result.error
    ? res.status(result.status || 400).json({ error: result.error })
    : res.status(200).json(result));
  const needPost = () => (req.method !== 'POST' ? res.status(405).json({ error: 'POST only' }) : null);

  switch (action) {
    case 'line-get': {
      const [line, channels] = await Promise.all([getPhoneLine(supabase, userId), availableChannels(supabase, userId)]);
      const rent = rentSettings();
      return res.status(200).json({ line: publicLine(line), channels, rent });
    }
    case 'line-verify-start':
      return needPost() || send(await startVerification(supabase, userId, req.body?.phone));
    case 'line-verify-resend':
      return needPost() || send(await resendVerification(supabase, userId));
    case 'line-verify-code':
      return needPost() || send(await submitVerificationCode(supabase, userId, req.body?.code));
    case 'line-verify-status':
      return send(await checkVerification(supabase, userId));
    case 'line-rent-search':
      return send(await searchNumbers({ country: req.query?.country || 'US', areaCode: req.query?.areaCode }));
    case 'line-rent-buy':
      return needPost() || send(await rentNumber(supabase, userId, req.body?.phoneNumber));
    case 'line-remove':
      return needPost() || send(await removeLine(supabase, userId));
    default:
      return res.status(400).json({ error: 'Unknown action' });
  }
}
