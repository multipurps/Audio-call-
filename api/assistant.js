import { normalizeMood, moodOfCall } from '../lib/callMood.js';
import { whatsappUnderMaintenance, WHATSAPP_MAINTENANCE_MESSAGE } from '../lib/whatsappMaintenance.js';
import { fetchGlobalAi, globalAiSection } from '../lib/globalAi.js';
import { userError } from '../lib/userFacing.js';
import { LANGUAGE_NAMES } from '../lib/callLanguages.js';
// Languages the transcription model accepts as a pinned language. Igbo is not
// one of them, so it is left to auto-detect.
const STT_LANGUAGES = new Set(['en', 'es', 'fr', 'pt', 'de', 'ha', 'yo', 'sw', 'ar', 'hi', 'zh']);
import { playgroundRoute } from '../lib/playground.js';
import { minutesLeft, minutesGate, NO_MINUTES_CHAT_REPLY } from '../lib/billing.js';
import { reserveCallCredits } from '../lib/creditReservation.js';
import { prepareCall, saveCallPlan, confirmCallPlan, attachCallPlans } from '../lib/callPlans.js';
import { loadFamiliarity, planLead } from '../lib/relationshipMemory.js';
import { resolveVoiceChoice, stripSpeechMarkers } from '../lib/voiceChoice.js';
import { resolveCallPlatform } from '../lib/callPlatform.js';
import { signPendingCall, verifyPendingCall } from '../lib/pendingCall.js';
import { liveVoiceSpeak } from '../lib/liveVoicePreview.js';
import { formatEmotionStateBlock, extractAndStripControlTags, shouldEndCall } from '../lib/emotionEngine.js';
import { createChatCompletion, hasConfiguredLlm } from '../lib/llmClient.js';
import { prepareTurnContext, consolidateAndStoreMemories, detectUserMemoryOperations, inferMemoryType } from '../lib/memoryManager.js';
import { getServiceClient, getAuthedUserId } from '../lib/supabaseAdmin.js';
import { wacallsPlaceAICall } from '../lib/wacallsClient.js';
import { mpRelayRequest } from '../lib/mpRelayClient.js';
import { resolvePersonSession } from '../lib/personSession.js';
import { endCallRow, isEndCallRequest, LIVE_CALL_STATUSES } from '../lib/callHangup.js';
import { OBJECTIVE_BOUNDARY_RULES, sanitizeObjective } from '../lib/callContextGuard.js';
import { buildSystemPrompt } from '../lib/appBrain.js';
import { xmaxTokenRoute } from '../lib/xmaxToken.js';
import { anamSessionRoute } from '../lib/anamSession.js';
import { anamAvatarsRoute, anamAvatarSelectRoute, anamAvatarCreateRoute, anamAvatarDeleteRoute } from '../lib/anamAvatars.js';
import { anamVoiceRoute, anamLlmRoute } from '../lib/anamLink.js';
import { sendCallNote, callNoteReply } from '../lib/callNote.js';
import { availableChannels } from '../lib/phoneLines.js';
import { createCallRecord, markCallPlaced, markCallFailed, findDuplicateActiveCall } from '../lib/callSession.js';
import { sameNumber } from '../lib/phoneNumbers.js';
import { classifyPlacementError, isRetryCommand, ownerMessageFor, planRetry, stripLanguagePrefix } from '../lib/callAttempts.js';
import { assistantIdentity } from '../lib/brainCore.js';
import { transcribeAudioBuffer, resolveSttApiKey } from '../lib/sttClient.js';
import { readVapid } from '../lib/vapid.js';
import { guardRateLimit } from '../lib/rateLimit.js';



// Home-screen "talk to the assistant" chat. Separate from the live in-call
// relay (server/relay.js) — this is the request/response layer where the
// user tells Emysa what they want done, Emysa decides whether that means
// placing a call to a saved contact, and the actual call outcome (busy, no
// answer, completed) gets posted back into the same thread later by the
// Twilio status webhook (see api/calls-status.js).
//
// Conversations are organized into chat_sessions ("Saved Chats") so the
// user can keep separate named threads instead of one endless conversation.
//
// Intent parsing (action=send) and voice-input transcription
// (action=transcribe) both use OpenAI: GPT Luna (`gpt-6-luna`) for the
// conversation, `gpt-4o-mini-transcribe` on /v1/audio/transcriptions for
// speech. Groq was removed entirely — the model this app used there was
// decommissioned, and no path may silently fall back to it.
export default async function handler(req, res) {
  // Last line of defence: an exception nobody caught used to end as a bare
  // platform 500 with nothing in the logs. Log the real cause with a short
  // reference and answer in the app's normal JSON shape.
  try {
    return await handleAssistant(req, res);
  } catch (err) {
    const ref = Math.random().toString(36).slice(2, 8);
    console.error('assistant: unhandled error', { ref, action: req.query?.action || req.body?.action, message: String(err?.message || err).slice(0, 300), stack: String(err?.stack || '').split('\n').slice(0, 6).join(' | ') });
    if (res.headersSent) return;
    res.setHeader?.('x-emysa-ref', ref);
    return res.status(500).json({ error: 'Something went wrong on our side. Please try again.', ref });
  }
}

async function handleAssistant(req, res) {
  const supabase = getServiceClient();
  if (req.query?.action === 'anam-llm') return anamLlmRoute(req, res, supabase);
  const userId = await getAuthedUserId(req, supabase);
  if (!userId) return res.status(401).json({ error: 'Not signed in' });

  const action = req.query?.action || req.body?.action;
  // Abuse brake on the actions that spend provider money. Polling/read
  // actions (sessions, messages) are deliberately not limited.
  const RATE_BUCKET = {
    send: 'ai-chat', prepareCall: 'ai-chat', confirmCall: 'call-place',
    sendImage: 'ai-media', transcribe: 'ai-media', speak: 'ai-media',
    summarizeCall: 'ai-media', playground: 'playground',
    'anam-session': 'ai-media', 'anam-avatar-create': 'ai-media',
  }[action];
  if (RATE_BUCKET && !guardRateLimit(res, userId, RATE_BUCKET)) return;
  switch (action) {
    case 'xmax-token': return xmaxTokenRoute(req, res, supabase, userId);
    case 'playground': return playgroundRoute(req, res, supabase, userId);
    case 'anam-avatars': return anamAvatarsRoute(req, res, supabase, userId);
    case 'anam-voice': return anamVoiceRoute(req, res, supabase, userId);
    case 'anam-avatar': return anamAvatarSelectRoute(req, res, supabase, userId);
    case 'anam-avatar-create': return anamAvatarCreateRoute(req, res, supabase, userId);
    case 'anam-avatar-delete': return anamAvatarDeleteRoute(req, res, supabase, userId);
    case 'anam-session': return anamSessionRoute(req, res, supabase, userId);
    case 'sessions': return listSessions(req, res, supabase, userId);
    case 'archiveSession': return archiveSession(req, res, supabase, userId);
    case 'messages': return listMessages(req, res, supabase, userId);
    case 'cancelCall': {
      if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
      if (!req.body?.sessionId) return res.status(400).json({ error: 'sessionId required' });
      const { error } = await supabase.from('call_plans').update({ status: 'cancelled' }).eq('user_id', userId).eq('session_id', req.body.sessionId).eq('status', 'pending');
      return res.status(error ? 500 : 200).json(error ? { error: error.message } : { ok: true });
    }
    case 'prepareCall': return prepareCall(req, res, supabase, userId);
    case 'confirmCall': return confirmCallPlan(req, res, supabase, userId);
    case 'send': return sendMessage(req, res, supabase, userId);
    case 'sendImage': return sendImage(req, res, supabase, userId);
    case 'transcribe': return transcribeAudio(req, res, supabase, userId);
    case 'speak': return speakText(req, res, supabase, userId);
    case 'logCallSummary': return logCallSummary(req, res, supabase, userId);
    case 'summarizeCall': return summarizeCall(req, res, supabase, userId);
    case 'deleteSession': return deleteSession(req, res, supabase, userId);
    case 'savePushSubscription': return savePushSubscription(req, res, supabase, userId);
    case 'pushKey': return res.status(200).json({ publicKey: readVapid(process.env).publicKey });
    default: return res.status(400).json({ error: 'Unknown or missing action' });
  }
}

// Folded in from the old api/save-push-subscription.js — small enough not
// to warrant its own function slot (Vercel Hobby caps a deployment at 12).
async function savePushSubscription(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { subscription } = req.body || {};
  if (!subscription?.endpoint || !subscription?.keys) return res.status(400).json({ error: 'Invalid subscription' });

  const { error } = await supabase.from('push_subscriptions').upsert(
    {
      user_id: userId,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth,
    },
    { onConflict: 'endpoint' }
  );
  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ ok: true });
}


// Synthesizes a short line of text through GPT-Live so the in-app "call"
// with Emysa is an actual voice back-and-forth, not text you have to read —
// used for the assistant's own replies on the call screen, independent of
// whether voice *input* (transcription) is working, so a Groq outage
// doesn't also silence output that has nothing to do with Groq.
async function speakText(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { text } = req.body || {};
  if (typeof text !== 'string' || !text.trim() || text.length > 4000) return res.status(400).json({ error: 'Text required (maximum 4000 characters)' });

  // The in-app call speaks in the Standard voice the user chose (GPT-Live). A failure is
  // reported to the call screen instead of being hidden.
  const choice = await resolveVoiceChoice(supabase, userId);
  console.log(`[voice] in-app speak provider=${choice.provider} voice=${choice.voiceId} source=${choice.source}${choice.lookupError ? ' lookupError=1' : ''}`);


  if (choice.mode === 'live') {
    const apiKey = process.env.OPENAI_API_KEY || process.env.LUNA_API_KEY;
    const line = stripSpeechMarkers(text).slice(0, 600);
    if (!line) return res.status(400).json({ error: 'Text required' });
    try {
      const wav = await liveVoiceSpeak(choice.voiceId, line, { apiKey });
      return res.status(200).json({ audioBase64: wav.toString('base64'), mimeType: 'audio/wav', voice: choice.voiceId, provider: choice.provider });
    } catch (err) {
      console.error('speakText: GPT-Live speech failed:', String(err?.message || err).slice(0, 300));
      return res.status(err?.statusCode || 502).json({ error: 'Speech generation failed', detail: String(err?.message || err).slice(0, 300) });
    }
  }

}

async function listSessions(req, res, supabase, userId) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  const archived = req.query?.archived === 'true';
  let query = supabase.from('chat_sessions').select('id,title,created_at,updated_at,archived')
    .eq('user_id', userId).eq('archived', archived);
  let relatedCalls = [];
  let plans = [];
  let contactNamesById = new Map();
  if (req.query?.callRelated === 'true') {
    const [callsResult, plansResult] = await Promise.all([
      supabase.from('calls').select('id,session_id,to_number,contact_id,created_at').eq('user_id', userId).not('session_id', 'is', null).order('created_at', { ascending: false }).limit(1000),
      supabase.from('call_plans').select('session_id,label,contact_id,created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(1000),
    ]);
    if (callsResult.error || plansResult.error) return res.status(500).json({ error: 'Could not load call conversations' });
    relatedCalls = callsResult.data || [];
    plans = plansResult.data || [];
    const ids = [...new Set([...relatedCalls, ...plans].map((r) => r.session_id))];
    if (!ids.length) return res.status(200).json({ sessions: [] });
    query = query.in('id', ids);
    const contactIds = [...new Set([...relatedCalls, ...plans].map((r) => r.contact_id).filter(Boolean))];
    if (contactIds.length) {
      const { data: contacts } = await supabase.from('contacts').select('id,name').in('id', contactIds);
      contactNamesById = new Map((contacts || []).map((c) => [c.id, c.name]));
    }
  }
  const { data, error } = await query.order('updated_at', { ascending: false }).limit(100);
  if (error) return res.status(500).json({ error: error.message });
  // Last-message preview per session, so rows read like conversations
  // instead of repeating the number/name as their own subtitle.
  const previewBySession = new Map();
  if (data?.length) {
    const { data: recentMsgs } = await supabase.from('assistant_messages')
      .select('session_id,content,created_at')
      .eq('user_id', userId)
      .in('session_id', data.map((x) => x.id))
      .order('created_at', { ascending: false })
      .limit(500);
    for (const m of recentMsgs || []) {
      if (!previewBySession.has(m.session_id) && m.content) previewBySession.set(m.session_id, String(m.content).slice(0, 120));
    }
  }
  const sessions = (data || []).map((session) => {
    const call = relatedCalls.find((c) => c.session_id === session.id);
    const plan = plans.find((p) => p.session_id === session.id);
    const contactId = call?.contact_id || plan?.contact_id || null;
    return {
      ...session,
      contact_id: contactId,
      // Prefer the saved contact's real name over a plan's free-text label
      // or a bare phone number, so the list reads "Mr A" instead of digits.
      call_label: (contactId && contactNamesById.get(contactId)) || plan?.label || call?.to_number || null,
      contact_name: (contactId && contactNamesById.get(contactId)) || null,
      to_number: call?.to_number || null,
      preview: previewBySession.get(session.id) || null,
      call_id: call?.id || null,
    };
  });
  return res.status(200).json({ sessions });
}

async function archiveSession(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { sessionId, archived } = req.body || {};
  if (!sessionId) return res.status(400).json({ error: 'sessionId required' });
  const { error } = await supabase.from('chat_sessions').update({ archived: !!archived }).eq('id', sessionId).eq('user_id', userId);
  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ ok: true });
}

async function deleteSession(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { sessionId } = req.body || {};
  if (!sessionId) return res.status(400).json({ error: 'sessionId required' });
  const { error } = await supabase.from('chat_sessions').delete().eq('id', sessionId).eq('user_id', userId);
  if (error) return res.status(500).json({ error: error.message });
  return res.status(200).json({ ok: true });
}

// Users who were chatting before "Saved Chats" existed have messages with no
// session_id. Fold them into a single session on first read after upgrade,
// titled from their first message, so nothing they already said disappears.
async function resolveDefaultSession(supabase, userId) {
  const { data: mostRecent } = await supabase
    .from('chat_sessions')
    .select('id')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (mostRecent) return mostRecent.id;

  const { data: orphans } = await supabase
    .from('assistant_messages')
    .select('id,role,content,created_at')
    .eq('user_id', userId)
    .is('session_id', null)
    .order('created_at', { ascending: true });
  if (!orphans?.length) return null;

  const firstUserMsg = orphans.find((m) => m.role === 'user');
  const title = titleFromText(firstUserMsg?.content) || 'Saved chat';
  const { data: session, error } = await supabase
    .from('chat_sessions')
    .insert({ user_id: userId, title, updated_at: orphans[orphans.length - 1].created_at })
    .select()
    .single();
  if (error) throw new Error(error.message);

  await supabase.from('assistant_messages').update({ session_id: session.id }).in('id', orphans.map((m) => m.id));
  return session.id;
}

function titleFromText(text) {
  if (!text) return null;
  const words = text.trim().split(/\s+/).slice(0, 6).join(' ');
  const capped = words.length > 42 ? words.slice(0, 42).trimEnd() + '…' : words;
  return capped.charAt(0).toUpperCase() + capped.slice(1);
}

async function listMessages(req, res, supabase, userId) {
  // A short reference the app shows beside a load error, so one tap on a
  // broken conversation can be matched to its exact line in the server log.
  const ref = Math.random().toString(36).slice(2, 8);
  res.setHeader?.('x-emysa-ref', ref);
  console.log('listMessages: start', { ref, sessionId: req.query?.sessionId || null });
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  let sessionId = req.query?.sessionId || null;
  if (!sessionId) {
    try {
      sessionId = await resolveDefaultSession(supabase, userId);
    } catch (err) {
      console.error('listMessages: default session failed', { ref, message: err.message });
      return res.status(500).json({ error: 'Could not load this conversation just now.' });
    }
  }
  if (!sessionId) return res.status(200).json({ messages: [], sessionId: null });

  // Old rows may have source NULL (pre-sql/008): `source <> 'call'` drops
  // them in Postgres, so include nulls explicitly. If the source column
  // itself is missing in prod, fall back to an unfiltered read rather
  // than failing the whole conversation. A thread shows its NEWEST 200
  // messages (read newest-first, then put back in order), never its oldest.
  // Last resort is a smaller read: a slow database must not hide a thread.
  const read = (limit, filtered, newestFirst = false) => {
    let q = supabase.from('assistant_messages').select('*').eq('user_id', userId).eq('session_id', sessionId);
    if (filtered) q = q.or('source.is.null,source.neq.call');
    return q.order('created_at', { ascending: !newestFirst }).limit(limit);
  };
  // Oldest-first keeps exact order for normal threads; only a thread that
  // fills the limit is re-read newest-first so its latest messages show.
  let { data, error } = await read(200, true);
  let filtered = true;
  if (error) {
    console.error('listMessages: filtered read failed', { sessionId, message: error.message, code: error.code });
    filtered = false;
    ({ data, error } = await read(200, false));
  }
  if (error) {
    console.error('listMessages: unfiltered read failed', { sessionId, message: error.message, code: error.code });
    ({ data, error } = await read(50, false));
  }
  if (error) {
    console.error('listMessages: every read failed', { ref, sessionId, message: error.message, code: error.code });
    return res.status(500).json({ error: 'Could not load this conversation just now.' });
  }
  if (!error && (data || []).length >= 200) {
    const newest = await read(200, filtered, true);
    if (!newest.error && newest.data) data = newest.data.slice().reverse();
  }
  // Call plans are decoration on the thread; a missing/broken call_plans
  // table must never make the conversation itself unloadable.
  let messages = data || [];
  try {
    messages = await attachCallPlans(supabase, userId, sessionId, data);
  } catch (err) {
    console.error('listMessages: call plans unavailable, serving thread without them', err?.message);
  }
  return res.status(200).json({ messages, sessionId });
}

async function insertMessage(supabase, userId, sessionId, role, content, callId = null, source = 'text') {
  const { data, error } = await supabase
    .from('assistant_messages')
    .insert({ user_id: userId, session_id: sessionId, role, content, call_id: callId, source })
    .select()
    .single();
  if (error) throw new Error(error.message);
  await supabase.from('chat_sessions').update({ updated_at: new Date().toISOString() }).eq('id', sessionId);
  return data;
}

// Handles a photo sent from the call screen's "More" menu (Camera/Photos).
// Goes through the same LLM client as text turns: GPT Luna (`gpt-6-luna`,
// text+image input, verified in OpenAI's model catalog) with the optional
// fal OpenRouter fallback — no separate vision provider.
async function sendImage(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { imageBase64, mimeType, caption, sessionId: incomingSessionId, source } = req.body || {};
  if (!imageBase64) return res.status(400).json({ error: 'imageBase64 required' });
  const msgSource = source === 'call' ? 'call' : 'text';
  if (!hasConfiguredLlm(process.env)) return res.status(500).json({ error: 'Vision not configured (missing LLM API key)' });

  let sessionId = incomingSessionId || null;
  if (sessionId) {
    const { data: owned } = await supabase.from('chat_sessions').select('id').eq('id', sessionId).eq('user_id', userId).maybeSingle();
    if (!owned) return res.status(404).json({ error: 'Chat not found' });
  }
  let isNewSession = false;
  if (!sessionId) {
    const { data: session, error } = await supabase
      .from('chat_sessions')
      .insert({ user_id: userId, title: 'Photo', archived: msgSource === 'call' })
      .select()
      .single();
    if (error) return res.status(500).json({ error: error.message });
    sessionId = session.id;
    isNewSession = true;
  }

  const newMessages = [];
  newMessages.push(await insertMessage(supabase, userId, sessionId, 'user', caption?.trim() || '📷 Sent a photo', null, msgSource));

  if (msgSource === 'text') {
    const left = await minutesLeft(supabase, userId);
    if (left && left.remaining < 1) {
      newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', NO_MINUTES_CHAT_REPLY, null, msgSource));
      return res.status(200).json({ messages: newMessages, sessionId, isNewSession, noMinutes: true });
    }
  }

  const dataUrl = `data:${mimeType || 'image/jpeg'};base64,${imageBase64}`;
  let reply = "Sorry, I couldn't look at that just now.";
  try {
    const llmResult = await createChatCompletion({
      messages: [
        {
          role: 'system',
          content:
            assistantIdentity() + " You are a warm, observant, natural voice companion. The user just shared a photo with you. Respond to what's actually in it naturally and conversationally, in 1-3 sentences, as if speaking out loud to a close friend.",
        },
        {
          role: 'user',
          content: [
            { type: 'text', text: caption?.trim() || "Here's a photo." },
            { type: 'image_url', image_url: { url: dataUrl } },
          ],
        },
      ],
      temperature: 0.5,
      max_tokens: 160,
    });
    if (!llmResult.ok) {
      console.error(`sendImage: vision request rejected (status ${llmResult.status}):`, llmResult.errorText);
    } else {
      const rawReply = llmResult.data?.choices?.[0]?.message?.content?.trim();
      if (rawReply) reply = extractAndStripControlTags(rawReply).cleanText || reply;
    }
  } catch (err) {
    console.error('sendImage: vision request threw:', err);
  }

  newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', reply, null, msgSource));
  return res.status(200).json({ messages: newMessages, sessionId, isNewSession });
}

// Pending-call tokens already used by this server instance (see sendMessage, phase two).
const consumedPendingCalls = new Set();

async function sendMessage(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const body = req.body || {};
  let { text, sessionId: incomingSessionId, source, channel, target } = body;
  // The mood the user picked for this message's call (null = natural, as before).
  let mood = normalizeMood(body.mood, body.argue === true);
  // Phase two of a call request: the reply has been delivered, now place the call
  // the server itself resolved in phase one (see the pendingCall response below).
  let pending = null;
  if (body.pendingCallToken) {
    pending = verifyPendingCall(body.pendingCallToken, userId);
    if (!pending) return res.status(400).json({ error: 'That call request expired. Ask me again and I will place it.' });
    ({ text, source, target } = pending);
    mood = normalizeMood(pending.mood); // phase two: the mood travels inside the signed token
    channel = pending.uiChannel;
    incomingSessionId = pending.sessionId;
  }
  if (typeof text !== 'string' || !text.trim() || text.length > 4000) return res.status(400).json({ error: 'Text required (maximum 4000 characters)' });
  // Which line to call out on — 'phone' (Twilio), or 'whatsapp'/'telegram'
  // (the user's linked personal account). Selected from the dropdown under
  // the Home header's call-channel button and sent explicitly with every
  // message. There is deliberately NO default here: a missing/unknown
  // channel used to silently mean Twilio, which is how a WhatsApp/Telegram
  // request could end up as a phone call. Twilio is only ever used when the
  // client says 'phone'.
  const uiChannel = ['phone', 'whatsapp', 'telegram'].includes(channel) ? channel : null;
  // 'call' = a live voice turn on the call screen — kept out of the home
  // chat list (which is meant to read as "what I typed / what got decided",
  // not a transcript of speaking out loud), but still written to
  // assistant_messages so the model still has real conversation context.
  const msgSource = source === 'call' ? 'call' : 'text';

  let sessionId = incomingSessionId || null;
  if (sessionId) {
    const { data: owned } = await supabase.from('chat_sessions').select('id').eq('id', sessionId).eq('user_id', userId).maybeSingle();
    if (!owned) return res.status(404).json({ error: 'Chat not found' });
  }
  let isNewSession = false;
  if (!sessionId) {
    const { data: session, error } = await supabase
      .from('chat_sessions')
      .insert({ user_id: userId, title: titleFromText(text) || 'New chat', archived: msgSource === 'call' }) // voice calls with Emysa must not pile up in Recent
      .select()
      .single();
    if (error) return res.status(500).json({ error: error.message });
    sessionId = session.id;
    isNewSession = true;
  }

  // Phase two continues a turn whose user message was already saved in phase one.
  const userMsg = pending ? null : await insertMessage(supabase, userId, sessionId, 'user', text.trim(), null, msgSource);
  const newMessages = userMsg ? [userMsg] : [];
  let sessionSwitched = false;
  // Memory/emotion commit on EVERY turn type, not only conversational
  // replies: "Never mention the price, call Sam" is exactly the turn where
  // the rule must persist. respond() runs the commit once, whichever path
  // (call, retry, note, end-call, no-minutes, error) produced the reply.
  let turnCommit = null;
  let turnCommitted = false;
  const respond = async (extra = {}) => {
    if (!turnCommitted && !pending) {
      turnCommitted = true;
      try {
        if (turnCommit) await turnCommit();
        else {
          // Early-return paths never built a turn context; still persist
          // any fact/rule/forget the user just stated.
          const ops = detectUserMemoryOperations(text.trim());
          const candidates = [...ops.corrections, ...ops.newFacts];
          if (candidates.length || ops.forgetTopics.length) {
            await consolidateAndStoreMemories({ supabase, userId, candidates, forgetTopics: ops.forgetTopics });
          }
        }
      } catch (err) { console.error('[memory] turn commit failed:', String(err?.message || err).slice(0, 160)); }
    }
    return res.status(200).json({ messages: newMessages, sessionId, isNewSession, sessionSwitched, ...extra });
  };

  // "End the call" typed/spoken in chat ends THIS conversation's live call.
  // Scoped by the chat session id, never by "the most recent call overall",
  // so it can't hang up a different person's call (same rule as retries).
  if (!pending && isEndCallRequest(text)) {
    const { data: liveCall } = await supabase.from('calls').select('*')
      .eq('user_id', userId).eq('session_id', sessionId).in('status', LIVE_CALL_STATUSES)
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    let replyText;
    if (!liveCall) {
      replyText = "There's no active call in this chat right now.";
    } else {
      let who = liveCall.to_number || 'them';
      if (liveCall.contact_id) {
        const { data: c } = await supabase.from('contacts').select('name').eq('id', liveCall.contact_id).eq('user_id', userId).maybeSingle();
        if (c?.name) who = c.name;
      }
      const result = await endCallRow(supabase, userId, liveCall);
      replyText = result.ok
        ? (result.alreadyEnded ? `The call with ${who} had already ended.` : `Ended the call with ${who}.`)
        : `I couldn't end the call with ${who}: ${result.error}. Use the End button on the call screen.`;
    }
    newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', replyText, liveCall?.id || null, msgSource));
    return await respond();
  }

  // While a call from THIS chat is live, a typed message is a note for Emysa
  // (new info to pass along). Scoped by chat session like "end the call".
  // Dial requests are left alone so "call Sam" still places a call.
  if (!pending && msgSource !== 'call' && !/^\s*(call|dial|ring|phone)\b/i.test(text)) {
    const { data: noteCall } = await supabase.from('calls').select('*')
      .eq('user_id', userId).eq('session_id', sessionId).in('status', LIVE_CALL_STATUSES)
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (noteCall) {
      const result = await sendCallNote(noteCall, text.trim());
      const replyText = callNoteReply(text, result); // one voice: the same "I" that is on the call
      newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', replyText, noteCall.id, msgSource));
      return await respond();
    }
  }

  // No minutes: answer here, without touching the AI model (no model, memory or embedding cost at all).
  // Not applied to phase two of a call request or to live voice turns, which belong to a call that was
  // already allowed to start, and "end the call" / call notes were handled above. If the balance cannot be
  // read (null), the message goes through rather than locking someone out over a hiccup.
  if (!pending && msgSource === 'text') {
    const left = await minutesLeft(supabase, userId);
    if (left && left.remaining < 1) {
      newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', NO_MINUTES_CHAT_REPLY, null, msgSource));
      return await respond({ noMinutes: true });
    }
  }

  if (!pending && !hasConfiguredLlm(process.env)) {
    newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', "I'm not fully set up yet — the assistant's API key hasn't been added on the server.", null, msgSource));
    return await respond();
  }

  let contacts;
  let history = null;
  let turnContext = null;
  if (pending) {
    ({ data: contacts } = await supabase.from('contacts').select('id,name,phone_number').eq('user_id', userId));
  } else {
  [{ data: contacts }, { data: history }, turnContext] = await Promise.all([
    supabase.from('contacts').select('id,name,phone_number').eq('user_id', userId),
    supabase
      .from('assistant_messages')
      .select('role,content')
      .eq('user_id', userId)
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false })
      .limit(20),
    prepareTurnContext({
      supabase,
      userId,
      userText: text.trim(),
      isVoiceCall: msgSource === 'call',
    }),
  ]);
  }
  const recentHistory = (history || []).reverse();
  const { emotionState, memoryBundle, commitTurn } = turnContext || {};
  if (commitTurn) turnCommit = () => commitTurn({});

  let chatMessages = null;
  if (!pending) {
  const { data: langProfile } = await supabase.from('profiles').select('language').eq('user_id', userId).maybeSingle();
  const userLanguage = LANGUAGE_NAMES[langProfile?.language] || 'English';
  const contactsList = (contacts || []).map((c) => `- ${c.name}`).join('\n') || '(no contacts saved yet)';
  const emotionBlock = formatEmotionStateBlock(emotionState);
  const globalAi = await fetchGlobalAi({ model: 'luna', mode: 'app', query: text, supabase });
  const systemPrompt = buildSystemPrompt({ userLanguage, contactsList, memoryPromptBlock: memoryBundle.promptBlock, emotionBlock, globalAiBlock: globalAi.block, isVoiceCall: msgSource === 'call' });

  chatMessages = [
    { role: 'system', content: systemPrompt },
    ...recentHistory.map((h) => ({ role: h.role === 'assistant' ? 'assistant' : 'user', content: h.content })),
  ];

  }

  let intent;
  if (pending) {
    intent = { ...pending.intent };
  } else try {
    const llmResult = await createChatCompletion({
      messages: chatMessages,
      temperature: 0.35,
      max_tokens: 280,
      response_format: { type: 'json_object' },
    });
    if (!llmResult.ok) throw new Error(llmResult.rawErrorText || llmResult.errorText || 'LLM request failed');
    const rawContent = llmResult.data?.choices?.[0]?.message?.content || '{}';
    try {
      intent = JSON.parse(rawContent);
    } catch {
      // If the provider returned plain text despite json_object mode, wrap it cleanly
      const jsonMatch = rawContent.match(/\{[\s\S]*\}/);
      intent = jsonMatch ? JSON.parse(jsonMatch[0]) : { action: 'reply', reply: rawContent.trim() };
    }
  } catch (err) {
    // Strict JSON-mode validators sometimes reject a perfectly good
    // conversational reply just because the model didn't wrap it in our
    // schema - but the actual text it tried to say is right there in the
    // error payload's failed_generation field. Use it instead of throwing
    // away a working reply and showing a generic failure.
    let recovered = null;
    try {
      const parsed = JSON.parse(err.message);
      const text = parsed?.error?.failed_generation;
      // `failed_generation` is meant to hold the model's actual attempted
      // reply text when it just forgot to wrap it in our JSON schema - but
      // some provider failures put a validator's own complaint in that same
      // field instead (schema/pattern-mismatch messages, not anything the
      // model meant to say to the user). Surfacing those verbatim as if
      // they were Emysa's reply is worse than the generic fallback below.
      const looksLikeValidatorError = typeof text === 'string'
        && /\b(did not match|expected pattern|invalid schema|schema valid|json valid|does not match the|must match)\b/i.test(text);
      if (text && typeof text === 'string' && !looksLikeValidatorError) recovered = text.trim();
    } catch {
      // err.message wasn't JSON (a network error, etc.) - nothing to recover.
    }
    if (recovered) {
      intent = { action: 'reply', reply: recovered };
    } else {
      console.error('assistant intent parse failed:', err);
      const detail = String(err?.message || err).slice(0, 220);
      newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', `Sorry, I couldn't process that right now. (${detail})`, null, msgSource));
      return await respond();
    }
  }

  // The natural reply the model wrote for a call request. It is what the user is told
  // BEFORE any call is placed (see the pendingCall response further down).
  const llmCallReply = ['call', 'retry'].includes(intent.action) && typeof intent.reply === 'string' ? intent.reply : null;

  // A platform named explicitly in this message (e.g. "call him on
  // WhatsApp") wins over the sticky line picker in the UI - naming it IS
  // choosing it, and should not be silently overridden by whatever the
  // button happened to be left on.
  // Explicit contact actions cannot be redirected by model output.
  if (target) {
    if (uiChannel === 'whatsapp' && whatsappUnderMaintenance()) return res.status(503).json({ error: WHATSAPP_MAINTENANCE_MESSAGE, code: 'whatsapp_maintenance' });
    if (!['whatsapp', 'telegram'].includes(uiChannel)) return res.status(400).json({ error: 'Use the pre-call flow for Phone' });
    const contact = (contacts || []).find((c) => c.id === target.contactId);
    if (!contact) return res.status(404).json({ error: 'Contact not found' });
    intent = { action: 'call', contactName: contact.name, phoneNumber: null, objective: text.trim(), channel: uiChannel };
  }
  // Which line: a line named in this message wins; a repeat ("call him again") stays on
  // the line this conversation already used; everything else uses the normal
  // resolver below. See lib/callPlatform.js.
  let priorCalls = [];
  let priorPlans = [];
  // "Try again" on its own is a repeat of this conversation's last call, whatever the
  // intent model made of it. Without this a bare "Try again" could be read as a new
  // call whose objective is the words "try again", or as small talk.
  const looksLikeRetry = !target && !pending && isRetryCommand(text);
  // The words "try again" are a command to the app. Even when the intent model files them under a new call (for
  // instance while a call is waiting to be confirmed), they must never become what the call is about.
  const objectiveIsRetryWords = intent.action !== 'retry' && Boolean(intent.objective) && isRetryCommand(intent.objective);
  if (intent.action === 'retry' || looksLikeRetry || objectiveIsRetryWords) {
    const [{ data: sessionCalls }, { data: sessionPlans }] = await Promise.all([
      supabase.from('calls').select('id,contact_id,to_number,objective,instructions,platform,status,retry_of,attempt_number,created_at')
        .eq('user_id', userId).eq('session_id', sessionId).order('created_at', { ascending: false }).limit(10),
      supabase.from('call_plans').select('to_number,contact_id,objective,script,created_at')
        .eq('user_id', userId).eq('session_id', sessionId).order('created_at', { ascending: false }).limit(1),
    ]);
    priorCalls = sessionCalls || [];
    priorPlans = sessionPlans || [];
    if (looksLikeRetry && intent.action !== 'retry' && !intent.phoneNumber && (priorCalls.length || priorPlans.length)) {
      console.log('[retry] bare retry command resolved to the conversation\'s last call');
      intent = { ...intent, action: 'retry', contactName: null, phoneNumber: null, objective: null };
    }
  }
  const platformChoice = resolveCallPlatform({ action: intent.action, intentChannel: intent.channel, uiChannel, priorCalls, plans: priorPlans });
  let callChannel = platformChoice.channel;
  if (intent.action === 'call' || intent.action === 'retry') {
    console.log(`[call-platform] action=${intent.action} channel=${callChannel || 'none'} source=${platformChoice.source}`);
  }
  if (callChannel === 'whatsapp' && whatsappUnderMaintenance() && (intent.action === 'call' || intent.action === 'retry')) {
    newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', WHATSAPP_MAINTENANCE_MESSAGE, null, msgSource));
    return await respond();
  }
  if (platformChoice.unsupported) {
    newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant',
      `The last call in this chat was on ${platformChoice.unsupported}, and I can't start those from here. Tell me which line to use (Phone, WhatsApp or Telegram) and I'll call.`, null, msgSource));
    return await respond();
  }

  if (intent.action === 'call' || intent.action === 'retry') {
    let contact = null;
    let retryToNumber = null;
    let retryObjective = null;
    let retryPlan = null;

    // Which lines does THIS user actually have? Twilio exists only for users
    // who verified or rented a number; WhatsApp only once it is linked.
    const lines = await availableChannels(supabase, userId);
    if (!callChannel) {
      // Not named in the message and no line picked in the app. If the user
      // has exactly one line there is nothing to ask; with two, ask; with
      // none, say how to set one up. Never guess between two real lines, and
      // never fall back to a line the user does not have.
      if (lines.whatsapp !== lines.phone) {
        callChannel = lines.whatsapp ? 'whatsapp' : 'phone';
      } else {
        const ask = lines.whatsapp && lines.phone
          ? 'Should I call on WhatsApp or your phone line?'
          : "You haven't set up a calling line yet. Open Profile, then Calling lines, to link WhatsApp or add a phone number.";
        newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', ask, null, msgSource));
        return await respond();
      }
    }
    if (callChannel === 'phone' && !lines.phone) {
      newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant',
        lines.whatsapp
          ? "Phone calling isn't set up on your account, so I'll only use WhatsApp. You can add a phone line in Profile, then Calling lines."
          : "Phone calling isn't set up on your account yet. Open Profile, then Calling lines, to add a number or link WhatsApp.",
        null, msgSource));
      return await respond();
    }

    if (intent.action === 'retry') {
      // Retry resolves against THIS conversation's own call history — never
      // the user's global "most recent call". The bug this replaces:
      // WhatsApp/Telegram retries looked up the last `social_calls` row for
      // the user, so after calling B from B's chat, "call him again" in A's
      // chat dialled B. A conversation that already identifies a contact
      // must never be redirected by another conversation's history, and a
      // conversation with nobody identifiable must ask, not guess.
      // The call to repeat: this conversation's most recent call on the
      // chosen line; failing that, its most recent call on any line (the
      // person is a property of the conversation, the line is not).
      retryPlan = planRetry(priorCalls, { channel: callChannel });
      const identityRow = retryPlan?.last || null;
      if (identityRow?.contact_id) {
        const { data: c } = await supabase.from('contacts').select('*').eq('id', identityRow.contact_id).maybeSingle();
        contact = c;
      }
      retryToNumber = retryPlan?.toNumber || null;
      retryObjective = retryPlan?.objective || null;

      if (!retryToNumber) {
        // A phone call prepared through the plan flow is this conversation's
        // only trace of who to call.
        const plan = priorPlans[0] || null;
        if (plan?.contact_id && !contact) {
          const { data: c } = await supabase.from('contacts').select('*').eq('id', plan.contact_id).maybeSingle();
          contact = c;
        }
        retryToNumber = plan?.to_number || null;
        retryObjective = plan?.objective || retryObjective;
      }
      if (!retryToNumber && contact?.phone_number) {
        retryToNumber = contact.phone_number;
      }
    } else if (target?.contactId) {
      contact = (contacts || []).find((c) => c.id === target.contactId);
    } else if (!intent.phoneNumber) {
      const name = (intent.contactName || '').trim().toLowerCase();
      if (name) {
        const exact = (contacts || []).filter((c) => c.name.toLowerCase() === name);
        const partial = (contacts || []).filter((c) => c.name.toLowerCase().includes(name) || name.includes(c.name.toLowerCase()));
        const matches = exact.length ? exact : partial;
        if (matches.length === 1) {
          contact = matches[0];
        } else if (matches.length > 1) {
          // Ambiguous — ask instead of guessing which one to dial.
          const list = matches.map((c) => c.name).join(', ');
          newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', `I've got a few contacts named like that — ${list}. Who do you mean?`, null, msgSource));
          return await respond();
        }
      }
    }

    const toNumber = intent.phoneNumber || contact?.phone_number || retryToNumber || null;
    // A number that belongs to a saved contact is that contact: the call screen, the history and the
    // messages use the name, never the bare number.
    if (!contact && toNumber) contact = (contacts || []).find((c) => sameNumber(c.phone_number, toNumber)) || null;
    const label = contact?.name || intent.phoneNumber || retryToNumber;

    if (!toNumber) {
      const msg =
        intent.action === 'retry'
          ? "I'm not sure who to call again yet — tell me who you'd like me to call."
          : "What number should I call? You can give me a phone number, or a name from your saved contacts.";
      newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', msg, null, msgSource));
      return await respond();
    }

    if (callChannel === 'phone' && !intent.objective && !retryObjective) {
      newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', `What would you like me to say to ${label}? Send your instructions and I'll prepare a summary before you tap Call Now.`, null, msgSource));
      return await respond();
    }
    // A retry keeps the objective of the call being repeated. The user's retry wording
    // ("try again") is a command to the app, never part of what the call is about; words
    // they add beyond it are appended.
    const addedObjective = intent.objective && !isRetryCommand(intent.objective) && intent.objective !== retryObjective ? intent.objective : null;
    // Retry wording as the objective of a new call is replaced by the purpose of the call it repeats.
    const lastCallObjective = objectiveIsRetryWords ? (stripLanguagePrefix(priorCalls?.[0]?.objective || '') || priorPlans?.[0]?.objective || '') : '';
    let objective = intent.action === 'retry'
      ? [retryObjective, addedObjective].filter(Boolean).join('\nAlso: ') || 'Say hello and share what the user wants to talk about.'
      : sanitizeObjective(objectiveIsRetryWords ? lastCallObjective : (intent.objective || '')) || 'Say hello and share what the user wants to talk about.';
    // "Try again" keeps the mood of the call being repeated unless a new one was picked.
    if (!mood && intent.action === 'retry' && retryPlan?.last?.id) mood = await moodOfCall(supabase, retryPlan.last.id);
    const { data: langProfile } = await supabase.from('profiles').select('language').eq('user_id', userId).maybeSingle();
    if (langProfile?.language && langProfile.language !== 'en') {
      const langName = LANGUAGE_NAMES[langProfile.language] || langProfile.language;
      objective = `Speak only in ${langName} for this entire call, regardless of what language this instruction is written in. ${objective}`;
    }

    if (callChannel === 'whatsapp' || callChannel === 'telegram') {
      const channelName = callChannel === 'whatsapp' ? 'WhatsApp' : 'Telegram';
      const gate = await reserveCallCredits(supabase, userId);
      if (!gate.ok) {
        newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', gate.error, null, msgSource));
        return await respond();
      }
      // The minutes held for this attempt are given back on every path that does not end up dialling (the
      // announce step, a bad number, a duplicate, a failed dial). Otherwise they stay held for 35 minutes and the
      // next try is refused with "Your other live call is using your remaining minutes".
      const releaseHeld = async () => {
        if (!gate.reservationId) return;
        try { await supabase.from('credit_reservations').update({ released_at: new Date().toISOString() }).eq('id', gate.reservationId).is('released_at', null); } catch { /* expiry is the backstop */ }
      };
      // Fail fast, before the relay round-trip: WhatsApp/Telegram calls only
      // resolve to a real account with a full international number — no way
      // to guess a country code for a bare local-format number.
      const digitsOnly = toNumber.replace(/[\s()-]/g, '');
      if (!/^\+[1-9]\d{7,14}$/.test(digitsOnly)) {
        await releaseHeld();
        const who = contact?.name ? `${contact.name}'s saved number (${toNumber})` : `That number (${toNumber})`;
        newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', `${who} needs a country code to call on ${channelName} — e.g. +14155552671. Update the contact or give me the full number.`, null, msgSource));
        return await respond();
      }
      // Social calls get their own row in `calls` (not just social_calls) so
      // they use the SAME header-spinner / call-screen UI Twilio calls
      // already get - the frontend only needs a callId + toNumber to open
      // it (see openCallFromMessage/trackActiveCall in app.js), and doesn't
      // care which platform placed the call.
      //
      // The row is created BEFORE dialing (status 'queued') so the assistant
      // pipeline can resolve it the instant the provider connects, and the
      // user's own instructions are preserved verbatim for that pipeline.
      const createSocialRow = async () => {
        await supabase.from('social_calls').insert({ user_id: userId, platform: callChannel, peer_identifier: digitsOnly, status: 'queued' })
          .then(({ error }) => { if (error) console.error('social_calls insert failed:', error.message); });
        // Throws on failure — a call we cannot track must not be dialled.
        const isRetry = intent.action === 'retry' && retryPlan;
        const lastInstructions = priorCalls?.[0]?.instructions && !isRetryCommand(priorCalls[0].instructions) ? priorCalls[0].instructions : null;
        const keptInstructions = isRetry
          ? [retryPlan.instructions, isRetryCommand(text) ? null : text.trim()].filter(Boolean).join('\n') || null
          : (isRetryCommand(text) ? lastInstructions : text.trim());
        return createCallRecord(supabase, userId, {
          platform: callChannel,
          toNumber: digitsOnly,
          objective,
          // The original instructions travel with every attempt; "try again" never replaces them.
          instructions: keptInstructions,
          contactId: contact?.id || null,
          sessionId,
          mood,
          ...(isRetry ? { retryOf: retryPlan.rootId, attemptNumber: retryPlan.attemptNumber } : {}),
        });
      };
      const markSocialRowFailed = async (callRow, reason, classification) => {
        await releaseHeld();
        if (!callRow) return;
        await markCallFailed(supabase, callRow.id, reason, {
          scope: classification?.scope || null,
          attemptState: classification?.attemptState || 'failed',
          ownerMessage: classification ? ownerMessageFor(classification, { label, channelName, reason: userError(reason, null) }) : null,
        });
        await supabase.from('social_calls')
          .update({ status: 'failed' })
          .eq('user_id', userId)
          .eq('platform', callChannel)
          .eq('peer_identifier', digitsOnly)
          .eq('status', 'queued');
      };
      const verb = intent.action === 'retry' ? 'again now' : 'now';

      // A second press while the first attempt is still ringing must not
      // dial again — surface the live call instead.
      const duplicate = await findDuplicateActiveCall(supabase, userId, callChannel, digitsOnly);
      if (duplicate) {
        await releaseHeld();
        newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', `I'm already calling ${label} on ${channelName}.`, duplicate.id, msgSource));
        return await respond({ channelUsed: callChannel, callId: duplicate.id, toNumber: digitsOnly, contactName: contact?.name || null });
      }

      // One person = one conversation: if this number already has a chat, this
      // chat folds into it and the client is told to switch to it.
      const person = await resolvePersonSession(supabase, userId, {
        sessionId, toNumber: digitsOnly, contactNumber: contact?.phone_number || null, contactId: contact?.id || null, label,
      });
      if (person.sessionId && person.sessionId !== sessionId) {
        sessionId = person.sessionId;
        sessionSwitched = true;
      }
      if (pending) {
        // Phase two is the only place a call is placed. A token works once per server
        // instance, so a double tap or a retried request cannot dial twice. A call that
        // is already ringing is caught by findDuplicateActiveCall above.
        if (consumedPendingCalls.has(pending.nonce)) { await releaseHeld(); return await respond({ channelUsed: callChannel, replayed: true }); }
        consumedPendingCalls.add(pending.nonce);
        if (consumedPendingCalls.size > 500) consumedPendingCalls.delete(consumedPendingCalls.values().next().value);
      } else {
        // Phase one: say what is about to happen, as written by the model, and let the
        // app deliver it. The call itself is placed by the follow-up request.
        const spoken = extractAndStripControlTags(llmCallReply || '').cleanText.trim().slice(0, 400);
        const replyText = spoken || `Sure, I'll call ${label} on ${channelName} now.`;
        const token = signPendingCall({
          uid: userId, sessionId, text: text.trim(), source: msgSource, uiChannel, target: target || null, mood,
          intent: { action: intent.action, contactName: intent.contactName || null, phoneNumber: intent.phoneNumber || null, objective: intent.objective || null, channel: callChannel },
        });
        await releaseHeld(); // phase two reserves again when it really dials
        newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', replyText, null, msgSource));
        return await respond({ pendingCall: { token, channel: callChannel, contactName: contact?.name || null, toNumber: digitsOnly }, channelUsed: callChannel });
      }
      const callRow = await createSocialRow();
      if (callRow?.duplicateOfAttempt) {
        // A simultaneous "try again" already created this attempt: report it, never dial twice.
        await releaseHeld();
        newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', `I'm already calling ${label} on ${channelName}.`, callRow.id, msgSource));
        return await respond({ channelUsed: callChannel, callId: callRow.id, toNumber: digitsOnly, contactName: contact?.name || null });
      }
      try {
        let platformCallId = null;
        if (callChannel === 'whatsapp') {
          const { data: waRow } = await supabase.from('whatsapp_accounts').select('wacalls_session_id').eq('user_id', userId).maybeSingle();
          if (!waRow?.wacalls_session_id) throw new Error('WhatsApp is not connected — link it in Profile first.');
          // Places the call and connects the assistant to it. A call that
          // rings with no assistant behind it is a failure, not a success:
          // this throws (after hanging up) so the user is told the truth.
          const placed = await wacallsPlaceAICall(userId, waRow.wacalls_session_id, digitsOnly, {
            appSessionId: sessionId, contactName: contact?.name || null,
            // Persist the provider id BEFORE the assistant bridge dials in.
            onCallStarted: async ({ callId }) => {
              platformCallId = callId;
              await markCallPlaced(supabase, callRow.id, { platformCallId: callId });
            },
          });
          platformCallId = placed.callId;
        } else {
          // Telegram goes through mp-relay (MadelineProto), never through
          // the old relay's fake-DH stub and never through Twilio. If the
          // deployed mp-relay has no call route yet, say exactly that.
          const { data: tgRow } = await supabase.from('telegram_accounts').select('status').eq('user_id', userId).maybeSingle();
          if (tgRow?.status !== 'connected') throw new Error('Telegram is not connected — link it in Profile first.');
          try {
            const result = await mpRelayRequest('/calls', { method: 'POST', body: { userId, to: digitsOnly, sessionId, contactName: contact?.name || null } });
            platformCallId = result?.callId || null;
            await markCallPlaced(supabase, callRow.id, { platformCallId });
          } catch (err) {
            if (err.statusCode === 404) throw new Error("the Telegram call service (mp-relay) doesn't have call support deployed yet.");
            if (err.statusCode === 401) {
              // mp-relay confirmed the account's auth key is dead (logged
              // out / revoked, not just a network blip) - clear the cached
              // "connected" row so the Connected Accounts screen stops
              // lying about it, same self-heal as the WhatsApp path.
              await supabase.from('telegram_accounts').update({ status: 'disconnected', display_name: null }).eq('user_id', userId);
              throw new Error('your Telegram session expired - reconnect Telegram in Profile and try again');
            }
            throw err;
          }
        }
        await supabase.from('social_calls').update({ status: 'ringing' })
          .eq('user_id', userId).eq('platform', callChannel).eq('peer_identifier', digitsOnly).eq('status', 'queued');
        newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', `Calling ${label} on ${channelName} ${verb}.`, callRow.id, msgSource));
        return await respond({ channelUsed: callChannel, callId: callRow.id, toNumber: digitsOnly, contactName: contact?.name || null });
      } catch (err) {
        const classification = classifyPlacementError(err);
        await markSocialRowFailed(callRow, err.message, classification);
        if (classification.ownerLinkDown) {
          // The OWNER's own linked account is down. Say so on the account's status (the
          // Connected accounts screen) so the owner sees it there; it is an internal
          // problem and never becomes a statement about the recipient.
          const table = callChannel === 'whatsapp' ? 'whatsapp_accounts' : 'telegram_accounts';
          await supabase.from(table).update({ status: 'disconnected', last_error: 'The link needs reconnecting' }).eq('user_id', userId);
        }
        console.warn('[call-placement] failed', { callId: callRow?.id, scope: classification.scope, attemptState: classification.attemptState, status: err?.statusCode || null, fromRelay: !!err?.fromRelay, error: String(err?.message || '').slice(0, 200) });
        newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', ownerMessageFor(classification, { label, channelName, reason: userError(err.message, null) }), callRow?.id || null, msgSource));
        return await respond({ channelUsed: callChannel });
      }
    }

    // Belt and braces: Twilio is only reachable on an explicit 'phone' line.
    if (callChannel !== 'phone') {
      newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', "I couldn't work out which line to call on. Pick Phone, WhatsApp or Telegram and try again.", null, msgSource));
      return await respond();
    }

    // "Try again" is a command to the app, never an instruction for the call: a retry carries the instructions
    // the user already gave (kept inside the earlier objective and plan), plus any words they add.
    const retryRun = intent.action === 'retry';
    const userWords = retryRun && isRetryCommand(text) ? '' : text.trim();
    const originalScript = retryRun ? (priorPlans[0]?.script || /User's instructions: ([\s\S]*)$/.exec(retryObjective || '')?.[1] || '') : '';
    const planScript = [originalScript, userWords].filter(Boolean).join('\n') || text.trim();
    try {
      const message = await saveCallPlan(supabase, userId, {
        sessionId, toNumber, contactId: contact?.id || null,
        objective: userWords ? `${objective}\nUser's instructions: ${userWords}` : objective, script: planScript,
        summary: `${planLead(await loadFamiliarity(supabase, userId, { contactId: contact?.id || null, toNumber }), label)} ${objective}`, label, mood,
      });
      newMessages.push(message);
      return await respond({ channelUsed: 'phone' });
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  }

  const rawReplyText = intent.reply || 'Sorry, could you say that again?';
  const { endCall, cleanText } = shouldEndCall(rawReplyText, text);
  const { moodTag } = extractAndStripControlTags(rawReplyText);
  const inlineMood = intent.mood ? { emotion: String(intent.mood) } : moodTag;
  const finalEmotion = await commitTurn({ moodTag: inlineMood });
  turnCommitted = true; // reply path already committed (with mood); respond() must not repeat it

  newMessages.push(await insertMessage(supabase, userId, sessionId, 'assistant', cleanText || 'Sorry, could you say that again?', null, msgSource));
  return await respond({
    endCall,
    emotionState: {
      primaryEmotion: finalEmotion.primaryEmotion,
      secondaryEmotion: finalEmotion.secondaryEmotion,
      intensity: finalEmotion.intensity,
    },
  });
}

// Posted once, when a voice call with Emysa ends — the home chat is meant
// to read like a log of decisions, not a transcript of talking out loud,
// so instead of leaving every "hey" / "how can I help" turn visible there
// (those were saved with source:'call' and are filtered out of the list),
// one clean line goes in summarizing what actually happened.
async function summarizeCall(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { transcript } = req.body || {};
  if (!transcript || !transcript.trim()) return res.status(400).json({ error: 'transcript required' });
  if (!hasConfiguredLlm(process.env)) return res.status(200).json({ summary: 'Had a call with Emysa.' });
  try {
    const llmResult = await createChatCompletion({
      messages: [
        {
          role: 'system',
          content:
            'Analyze this voice call with Emysa. Reply with a JSON object: {"summary": "ONE short plain sentence in third person logging what happened", "memories": ["up to 3 durable personal facts, preferences, or episodic takeaways worth remembering about the user, or empty array"]}.',
        },
        { role: 'user', content: transcript.slice(0, 4000) },
      ],
      temperature: 0.3,
      max_tokens: 180,
      response_format: { type: 'json_object' },
    });
    if (!llmResult.ok) {
      console.error(`summarizeCall: request rejected (status ${llmResult.status}):`, llmResult.errorText);
      return res.status(200).json({ summary: 'Had a call with Emysa.' });
    }
    const raw = llmResult.data?.choices?.[0]?.message?.content?.trim() || '';
    let summary = 'Had a call with Emysa.';
    let extractedMemories = [];
    try {
      const parsed = JSON.parse(raw);
      if (parsed.summary && typeof parsed.summary === 'string') summary = parsed.summary.trim();
      if (Array.isArray(parsed.memories)) extractedMemories = parsed.memories;
    } catch {
      if (raw && !raw.startsWith('{')) summary = raw;
    }
    if (extractedMemories.length > 0) {
      await consolidateAndStoreMemories({
        supabase,
        userId,
        candidates: extractedMemories.map((m) => ({
          content: String(m),
          memory_type: inferMemoryType(String(m)),
        })),
      });
    }
    return res.status(200).json({ summary: summary || 'Had a call with Emysa.' });
  } catch (err) {
    console.error('summarizeCall: request threw:', err);
    return res.status(200).json({ summary: 'Had a call with Emysa.' });
  }
}

async function logCallSummary(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const { sessionId, summary } = req.body || {};
  if (!sessionId || !summary || !summary.trim()) return res.status(400).json({ error: 'sessionId and summary required' });
  try {
    const row = await insertMessage(supabase, userId, sessionId, 'assistant', summary.trim(), null, 'text');
    return res.status(200).json({ message: row });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

async function transcribeAudio(req, res, supabase, userId) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!resolveSttApiKey(process.env)) return res.status(500).json({ error: 'Voice input not configured (missing OPENAI_API_KEY)' });

  const { audioBase64, mimeType } = req.body || {};
  if (!audioBase64) return res.status(400).json({ error: 'audioBase64 required' });

  try {
    const audioBytes = Buffer.from(audioBase64, 'base64');
    const ext = (mimeType || 'audio/webm').split('/')[1]?.split(';')[0] || 'webm';
    // Pin the language from Settings. Auto-detect on short or noisy audio was
    // guessing German, and Emysa then answered in German.
    const { data: langRow } = await supabase.from('profiles').select('language').eq('user_id', userId).maybeSingle();
    const language = STT_LANGUAGES.has(langRow?.language) ? langRow.language : undefined;
    const result = await transcribeAudioBuffer({
      language,
      bytes: audioBytes,
      filename: `voice.${ext}`,
      mimeType: mimeType || 'audio/webm',
    });
    if (!result.ok) {
      console.error(`transcribeAudio: OpenAI transcription rejected (status ${result.status}):`, result.error);
      return res.status(502).json({ error: 'Transcription failed', detail: result.error });
    }
    return res.status(200).json({ text: result.text });
  } catch (err) {
    console.error('transcribeAudio: request to OpenAI threw:', err);
    return res.status(500).json({ error: err.message || String(err) });
  }
}
