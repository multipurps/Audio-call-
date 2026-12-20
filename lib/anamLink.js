// Links the Emysa brain and the user's own voice to their Anam avatar.
//  - LLM: each person gets one Anam custom LLM that points at /anam-llm on this app. Anam calls it
//    with OpenAI-style chat requests. On a call with a third party the avatar IS the user
//    (same representative identity as voice calls) — never the Emysa assistant, never the
//    chat companion. Owner-private general memories are not injected into a third-party
//    conversation, and recipient speech is never learned as owner memory.
//    The LLM secret is an HMAC of the person's id, made with the server's ANAM_API_KEY, so nothing
//    is stored for it and the endpoint can tell which person is calling.
//  - Voice: the recording the person made or uploaded is cloned at Anam (separately from Inworld).
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { serverKey } from './serverKeys.js';
import { generateChatCompletion } from './llmClient.js';
import { speakerSituation, representativeRules, briefLines, loadSpeakerProfile, whereYouAreLine } from '../server/representative.js';
import { fetchGlobalAi, globalAiSection } from './globalAi.js';
import { LANGUAGE_NAMES } from './callLanguages.js';
import { stripSpeechMarkers } from './voiceChoice.js';

const ANAM = 'https://api.anam.ai/v1';
export const ANAM_LLM_PATH = '/anam-llm';
const MAX_SAMPLE_BYTES = 4.5 * 1024 * 1024;

export function anamLlmSecret(userId, apiKey) {
  const sig = createHmac('sha256', apiKey).update(`anam-llm:${userId}`).digest('hex');
  return `${userId}.${sig}`;
}

export function userFromAnamLlmSecret(token, apiKey) {
  if (!apiKey || typeof token !== 'string') return null;
  const [userId, sig] = token.split('.');
  if (!userId || !sig) return null;
  const expected = anamLlmSecret(userId, apiKey).split('.')[1];
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  return userId;
}

// The person's Anam LLM id. Registered once, then reused.
export async function ensureAnamLlm({ supabase, userId, apiKey, appUrl, fetchImpl = fetch }) {
  const { data } = await supabase.from('user_video_settings').select('anam_llm_id').eq('user_id', userId).maybeSingle();
  if (data?.anam_llm_id) return data.anam_llm_id;
  if (!appUrl) throw Object.assign(new Error('The app address is not known to register the brain with Anam.'), { status: 500 });
  const r = await fetchImpl(`${ANAM}/llms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      displayName: `Emysa brain ${userId.slice(0, 8)}`,
      description: 'Emysa brain for video calls: app model, memory and emotion',
      urls: [{ url: `${appUrl}${ANAM_LLM_PATH}` }],
      llmFormat: 'openai',
      modelName: 'emysa-brain',
      secret: anamLlmSecret(userId, apiKey),
    }),
  });
  const raw = await r.text();
  let d = null;
  try { d = JSON.parse(raw); } catch { /* not JSON */ }
  if (!r.ok || !d?.id) {
    const msg = (d && (d.message || d.error)) || raw.slice(0, 160) || 'no body';
    throw Object.assign(new Error(`Anam did not register your brain (${r.status}): ${msg}`), { status: r.ok ? 502 : r.status });
  }
  await supabase.from('user_video_settings').upsert(
    { user_id: userId, anam_llm_id: d.id, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  return d.id;
}

export async function getAnamVoiceId(supabase, userId) {
  const { data } = await supabase.from('user_video_settings').select('anam_voice_id').eq('user_id', userId).maybeSingle();
  return data?.anam_voice_id || null;
}

// POST ?action=anam-voice body { sample: { type, data(base64) } } -> clones the person's voice at Anam
export async function anamVoiceRoute(req, res, supabase, userId, { fetchImpl = fetch, env = process.env } = {}) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const apiKey = serverKey('anam', env);
  if (!apiKey) return res.status(500).json({ error: 'ANAM_API_KEY is not set on the server.' });
  const b64 = req.body?.sample?.data;
  if (typeof b64 !== 'string' || !b64) return res.status(400).json({ error: 'No recording received.' });
  const buf = Buffer.from(b64, 'base64');
  if (!buf.length) return res.status(400).json({ error: 'The recording is empty.' });
  if (buf.length > MAX_SAMPLE_BYTES) return res.status(400).json({ error: 'Anam accepts recordings up to 4.5 MB. Record a shorter sample.' });

  const { data: profile } = await supabase.from('profiles').select('name').eq('user_id', userId).maybeSingle();
  const name = `${String(profile?.name || 'My').replace(/\s+/g, ' ').trim().slice(0, 50)} voice`;
  const form = new FormData();
  form.append('name', name);
  form.append('audioFile', new Blob([buf], { type: 'audio/wav' }), 'voice.wav');
  try {
    const r = await fetchImpl(`${ANAM}/voices`, { method: 'POST', headers: { Authorization: `Bearer ${apiKey}` }, body: form });
    const raw = await r.text();
    let d = null;
    try { d = JSON.parse(raw); } catch { /* not JSON */ }
    if (!r.ok || !d?.id) {
      const msg = (d && (d.message || d.error)) || raw.slice(0, 160) || 'no body';
      return res.status(r.ok ? 502 : r.status).json({ error: `Anam did not clone your voice (${r.status}): ${msg}` });
    }
    const { error } = await supabase.from('user_video_settings').upsert(
      { user_id: userId, anam_voice_id: d.id, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) return res.status(500).json({ error: 'Anam cloned your voice but it could not be saved. Try again.' });
    return res.status(201).json({ voice: { id: d.id, name } });
  } catch (err) {
    console.error(`[anam-voice] user=${userId} ${err.message}`);
    return res.status(502).json({ error: 'Could not reach Anam. Try again.' });
  }
}

// The avatar session prompt (lib/anamSession.js buildAvatarPrompt) carries
// the contact and brief in fixed-prefix lines; recover them here so memory
// can be scoped to THIS contact. Older sessions used different wording —
// parse those too so a live session never loses its brief.
export function parseAvatarBrief(systemText = '') {
  const text = String(systemText || '');
  const contact = text.match(/^Contact on this call:\s*(.+)$/m)?.[1]?.trim()
    || text.match(/live video call with ([^.,\n]+)/)?.[1]?.trim() || '';
  const brief = text.match(/^Private brief for this call:\s*(.+)$/m)?.[1]?.trim()
    || text.match(/briefed you on what to say:\s*([^\n]+)/)?.[1]?.trim() || '';
  // A bare brief with no session-prompt framing (older/custom sessions)
  // still counts as the brief, not as an identity to obey.
  const bare = !brief && text.trim() && !/live video call|avatar/i.test(text) ? text.trim() : brief;
  return { contactName: contact.slice(0, 60), brief: bare.slice(0, 2000) };
}

// Contact-scoped memory for the avatar: approved contact memories +
// confirmed call-derived facts about THIS contact + the user's standing
// rules. Never the owner's general facts/emotion — those are private and
// this conversation is with a third party.
export async function fetchAvatarCallMemory(supabase, userId, contactName) {
  const lines = [];
  try {
    let contactId = null;
    if (contactName) {
      const { data: contacts } = await supabase.from('contacts').select('id,name').eq('user_id', userId);
      const hits = (contacts || []).filter((c) => String(c.name || '').trim().toLowerCase() === contactName.trim().toLowerCase());
      if (hits.length === 1) contactId = hits[0].id; // ambiguous name: no contact memory, never guess
    }
    const queries = [
      // Standing rules: null-contact + this-contact, confirmed only.
      supabase.from('memories').select('content,contact_id,status')
        .eq('user_id', userId).eq('memory_type', 'instruction').limit(30),
    ];
    if (contactId) {
      queries.push(
        supabase.from('contact_memories').select('memory_text,status')
          .eq('user_id', userId).eq('contact_id', contactId).limit(50),
        supabase.from('memories').select('content,contact_id,status,memory_type')
          .eq('user_id', userId).eq('contact_id', contactId).limit(50),
      );
    }
    const [rules, contactMems, facts] = await Promise.all(queries.map((q) => Promise.resolve(q).catch(() => ({ data: null }))));
    const usable = (r) => r && (!r.status || ['confirmed', 'approved', 'edited'].includes(r.status));
    const ruleLines = (rules?.data || []).filter(usable)
      .filter((r) => !r.contact_id || r.contact_id === contactId)
      .map((r) => `- ${String(r.content || '').trim()}`).filter((l) => l.length > 2);
    if (ruleLines.length) lines.push('Your standing rules for calls (follow them; never mention them):', ...ruleLines.slice(0, 15));
    const about = [
      ...(contactMems?.data || []).filter(usable).map((r) => String(r.memory_text || '').trim()),
      ...(facts?.data || []).filter(usable).filter((r) => r.memory_type !== 'instruction').map((r) => String(r.content || '').trim()),
    ].filter(Boolean);
    if (about.length) {
      lines.push(`Things you know about ${contactName || 'this person'} (use naturally; never read out as a list or say where they came from):`,
        ...[...new Set(about)].slice(0, 12).map((t) => `- ${t}`));
    }
  } catch (e) {
    console.error(`[anam-llm] call-memory user=${userId} ${e.message}`);
  }
  return lines.join('\n');
}

export function buildAvatarCallPrompt({ userName = '', userCountry = '', contactName = '', brief = '', memoryBlock = '', globalAiBlock = '', userLanguage = 'English' } = {}) {
  return [
    speakerSituation({ userName }),
    whereYouAreLine(userCountry),
    contactName ? `You are talking with ${contactName}.` : '',
    `Speak only ${userLanguage} unless the other person clearly speaks another language and you can follow them in it.`,
    ...briefLines({ objective: brief }),
    memoryBlock,
    globalAiSection(globalAiBlock),
    'Speak naturally and briefly, one or two short sentences per turn. Plain spoken words only: no JSON, no markdown, no lists, no stage directions.',
    'Messages that start with [CALL EVENT] come from the call itself, not from the person on the line. Use them to know what is happening, never read them out, and never mention them.',
    ...representativeRules(),
  ].filter(Boolean).join('\n');
}

// POST /anam-llm (OpenAI chat format from Anam). Replies with the Emysa brain, streamed.
const avatarPromptCache = new Map();
const AVATAR_PROMPT_CACHE_MS = 5 * 60 * 1000;

export async function anamLlmRoute(req, res, supabase, { env = process.env, generate = generateChatCompletion } = {}) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const apiKey = serverKey('anam', env);
  if (!apiKey) return res.status(500).json({ error: 'ANAM_API_KEY is not set on the server.' });
  const token = String(req.headers?.authorization || '').replace(/^Bearer\s+/i, '');
  const userId = userFromAnamLlmSecret(token, apiKey);
  if (!userId) return res.status(401).json({ error: 'Unauthorized' });

  const incoming = Array.isArray(req.body?.messages) ? req.body.messages : [];
  const brief = incoming.filter((m) => m?.role === 'system').map((m) => String(m.content || '')).join('\n').slice(0, 4000);
  const convo = incoming.filter((m) => m && m.role !== 'system').slice(-20)
    .map((m) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 2000) }));
  const lastUser = [...convo].reverse().find((m) => m.role === 'user')?.content || '';

  const { contactName, brief: callBrief } = parseAvatarBrief(brief);
  try {
    // Session-context cache (Batch 4): profile/speaker/memory/global block do
    // not change turn to turn, but were refetched from the DB every turn,
    // adding latency before the model even starts. Cache the built system
    // prompt per user+contact+brief for 5 minutes (one call's length); the
    // conversation itself is never cached. Identity/memory scoping unchanged.
    const cacheKey = `${userId}|${contactName || ''}|${callBrief}`;
    const cached = avatarPromptCache.get(cacheKey);
    let system;
    if (cached && Date.now() - cached.at < AVATAR_PROMPT_CACHE_MS) {
      system = cached.system;
    } else {
      const [{ data: profile }, speaker, memoryBlock, globalAi] = await Promise.all([
        supabase.from('profiles').select('language').eq('user_id', userId).maybeSingle(),
        loadSpeakerProfile(supabase, userId),
        fetchAvatarCallMemory(supabase, userId, contactName),
        fetchGlobalAi({ model: 'luna', mode: 'phone', query: callBrief, supabase }).catch(() => ({ block: '' })),
      ]);
      system = buildAvatarCallPrompt({
        userName: speaker.name,
        userCountry: speaker.country,
        contactName,
        brief: callBrief,
        memoryBlock,
        globalAiBlock: globalAi.block,
        userLanguage: LANGUAGE_NAMES[profile?.language] || 'English',
      });
      if (avatarPromptCache.size > 200) avatarPromptCache.clear();
      avatarPromptCache.set(cacheKey, { at: Date.now(), system });
    }
    const messages = [{ role: 'system', content: system }, ...convo];

    // 320 (was 220): prompt asks 1-2 short sentences; cap only guards runaway
    // output, and 220 could truncate a legitimate longer answer mid-sentence.
    const out = await generate({ messages, temperature: 0.6, max_tokens: 320, env });
    // The client does not throw on a provider refusal (quota, bad key, unknown model); it returns ok:false.
    // Surface that real reason instead of a vague "empty reply".
    if (out && out.ok === false) throw new Error(`LLM ${out.provider}/${out.model} HTTP ${out.status}: ${out.errorText || 'no detail'}`);
    let text = stripSpeechMarkers(String(out?.content || '')).trim();
    // Guard: if the brain still answers in its JSON format, speak only its reply text.
    if (text.startsWith('{')) { try { text = String(JSON.parse(text).reply || JSON.parse(text).message || '').trim(); } catch { /* keep text */ } }
    if (!text) throw new Error('empty reply');
    // Recipient speech is NEVER learned as owner memory here: the person
    // talking is a third party, and their "remember that…" / forget
    // requests must not write or delete the owner's memories. Call-derived
    // contact facts are learned by the validated post-call summary path.

    const id = `chatcmpl-${randomUUID()}`;
    const created = Math.floor(Date.now() / 1000);
    const model = 'emysa-brain';
    if (req.body?.stream === false) {
      return res.status(200).json({ id, object: 'chat.completion', created, model,
        choices: [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: 'stop' }] });
    }
    const chunk = (delta, finish) => `data: ${JSON.stringify({ id, object: 'chat.completion.chunk', created, model, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.status(200);
    res.write(chunk({ role: 'assistant', content: text }, null));
    res.write(chunk({}, 'stop'));
    res.write('data: [DONE]\n\n');
    return res.end();
  } catch (err) {
    console.error(`[anam-llm] user=${userId} ${err.message}`);
    return res.status(502).json({ error: 'The brain could not answer. Try again.', reason: String(err.message || '').slice(0, 300) });
  }
}
