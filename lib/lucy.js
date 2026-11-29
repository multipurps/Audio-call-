// Live Swap on Decart Lucy 2.5 through Fal (ported from the live-call app). The browser only ever holds a
// short-lived Fal realtime token; FAL_KEY stays on the server.
// POST /api/assistant?action=lucy  body: { op: 'token' } -> { token }
//                                         { op: 'describe', imageUrl } -> { description }
export const LUCY_APP = 'decart/lucy-2-5/realtime';

export async function mintFalToken({ falKey, app = LUCY_APP, fetchImpl = fetch }) {
  const r = await fetchImpl('https://rest.fal.ai/tokens/realtime', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Key ${falKey}` },
    body: JSON.stringify({ app, allowed_apps: [app], duration: 120 }),
  });
  const raw = await r.text();
  let parsed = null; try { parsed = JSON.parse(raw); } catch { /* plain text */ }
  let token = null;
  if (typeof parsed === 'string') token = parsed;
  else if (parsed && typeof parsed === 'object' && parsed.token) token = parsed.token;
  else if (r.ok && parsed === null) token = raw.trim();
  if (!r.ok || !token) {
    const err = new Error(`Fal returned ${r.status}`);
    err.status = r.ok ? 502 : r.status;
    throw err;
  }
  return token;
}

const DESCRIBE_SYSTEM = `You describe a reference photo for an AI video character-swap tool. Your description gets pasted directly into the instruction "Substitute the character in the video with <your description>."

STRICT RULES - precision matters more than detail:
- Describe ONLY what is clearly, visibly present in the photo: hairstyle and hair color exactly as shown, skin tone, visible clothing (type, color, pattern), and any distinctive visible features (glasses, jewelry, facial hair).
- NEVER invent, assume, or add anything not clearly visible. If you are not sure about a detail, leave it out.
- Do not describe the background or setting, only the person.
- Output ONLY the description clause itself (lowercase start, no leading "a photo of"), 1-2 sentences, in this style:
"a young person wearing a short-sleeved pink top with white ribbon ties on the back, loose pink pants, and short brown hair tied in a side ponytail."`;

export async function describeReference({ imageUrl, apiKey, fetchImpl = fetch }) {
  let live = [];
  try {
    const lr = await fetchImpl('https://api.groq.com/openai/v1/models', { headers: { Authorization: `Bearer ${apiKey}` } });
    const ld = await lr.json().catch(() => ({}));
    live = (ld.data || []).map((m) => m.id).filter((id) => /llama-4|scout|maverick|vision|[-_]vl\b|qwen.*vl/i.test(id));
  } catch { /* use the static list */ }
  const models = [...new Set([process.env.GROQ_VISION_MODEL, ...live, 'meta-llama/llama-4-scout-17b-16e-instruct'].filter(Boolean))];
  for (const model of models) {
    const r = await fetchImpl('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model, temperature: 0.2, max_tokens: 160,
        messages: [
          { role: 'system', content: DESCRIBE_SYSTEM },
          { role: 'user', content: [{ type: 'text', text: 'Describe this reference photo per the rules.' }, { type: 'image_url', image_url: { url: imageUrl } }] },
        ],
      }),
    });
    if (!r.ok) continue;
    const d = await r.json().catch(() => ({}));
    const text = String(d?.choices?.[0]?.message?.content || '').trim().replace(/^["']|["']$/g, '').replace(/\.$/, '');
    if (text) return text.slice(0, 400);
  }
  return '';
}

export async function lucyRoute(req, res, supabase, userId, { fetchImpl = fetch, env = process.env } = {}) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const body = req.body || {};
  try {
    if (body.op === 'token') {
      const falKey = (env.FAL_KEY || '').trim();
      if (!falKey) return res.status(400).json({ error: 'FAL_KEY is not set on the server.' });
      return res.status(200).json({ token: await mintFalToken({ falKey, fetchImpl }) });
    }
    if (body.op === 'describe') {
      const apiKey = (env.GROQ_API_KEY || '').trim();
      const imageUrl = String(body.imageUrl || '');
      if (!apiKey || !/^https:\/\//.test(imageUrl)) return res.status(200).json({ description: '' });
      return res.status(200).json({ description: await describeReference({ imageUrl, apiKey, fetchImpl }) });
    }
    return res.status(400).json({ error: 'op must be token or describe' });
  } catch (err) {
    console.error(`[lucy] user=${userId} ${err.message}`);
    return res.status(err.status || 500).json({ error: err.message || 'Live Swap service failed' });
  }
}
