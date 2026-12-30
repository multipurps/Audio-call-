// The browser listen-in token: a short-lived HMAC grant per call, scoped to
// that call's monitor session, minted only for the owning user's live calls.
// The signature scheme must stay byte-identical to the pipecat service's
// verify_monitor_token (pipecat-service/app/monitor.py):
//   token = `${exp}.${userId}.${hex(hmac_sha256(SECRET, `monitor:${sessionId}:${userId}:${exp}`))}`
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { database, loadApi, request } from './helpers.mjs';

const SECRET = 'monitor-secret-test';
const ENV = {
  ASSISTANT_BRIDGE_SECRET: SECRET,
  PUBLIC_ASSISTANT_WS_URL: 'wss://assistant.test/stream',
  OPENAI_API_KEY: 'test-only',
};

function fixture(extra = {}) {
  const db = database({
    calls: [
      {
        id: 'call-live', user_id: 'user-1', platform: 'whatsapp', to_number: '+15550001',
        platform_call_id: '42', status: 'in_progress', transcript: [],
        created_at: new Date().toISOString(),
      },
      {
        id: 'call-done', user_id: 'user-1', platform: 'whatsapp', to_number: '+15550001',
        platform_call_id: '43', status: 'completed', transcript: [],
        created_at: new Date().toISOString(),
      },
      {
        id: 'call-phone', user_id: 'user-1', platform: 'twilio', to_number: '+15550001',
        platform_call_id: null, status: 'in_progress', transcript: [],
        created_at: new Date().toISOString(),
      },
      {
        id: 'call-foreign', user_id: 'user-2', platform: 'whatsapp', to_number: '+15550001',
        platform_call_id: '44', status: 'in_progress', transcript: [],
        created_at: new Date().toISOString(),
      },
    ],
  });
  return { db, extra };
}

async function setup(env = ENV) {
  const f = fixture();
  const { default: handler } = await loadApi('api/calls.js', f.db, async (url) => {
    throw new Error(`Unexpected external call: ${url}`);
  }, env);
  return { ...f, handler };
}

test('monitor-token mints a per-call grant matching the pipecat HMAC scheme exactly', async () => {
  const f = await setup();
  const res = await request(f.handler, 'monitor-token', { callId: 'call-live' });
  assert.equal(res.code, 200, JSON.stringify(res.data));
  const { token, sessionId, url, sampleRate } = res.data;
  assert.equal(sessionId, 'call-42');
  assert.equal(sampleRate, 16000);

  // Shape: exp.user.sig
  const parts = token.split('.');
  assert.equal(parts.length, 3);
  const [exp, userId, sig] = parts;
  assert.equal(userId, 'user-1');
  assert.ok(Number(exp) > Date.now() / 1000, 'token must be a future expiry');

  // Signature: HMAC-SHA256(secret, `monitor:${sessionId}:${userId}:${exp}`)
  const expected = createHmac('sha256', SECRET)
    .update(`monitor:${sessionId}:${userId}:${exp}`)
    .digest('hex');
  assert.equal(sig, expected, 'JS mint must verify against Python verify_monitor_token');

  // URL: browser-reachable ws base with /stream swapped for /monitor.
  assert.ok(url.startsWith('wss://assistant.test/monitor/call-42?token='), url);
  assert.ok(url.includes(encodeURIComponent(token)));
});

test('monitor-token only serves the call\'s owner', async () => {
  const f = await setup();
  assert.equal((await request(f.handler, 'monitor-token', { callId: 'call-foreign' })).code, 404);
  assert.equal((await request(f.handler, 'monitor-token', { callId: 'nope' })).code, 404);
});

test('monitor-token refuses finished calls and lines with no monitor stream', async () => {
  const f = await setup();
  const done = await request(f.handler, 'monitor-token', { callId: 'call-done' });
  assert.equal(done.code, 409);
  assert.match(done.data.error, /not live/i);
  // A phone call is always on the call service under its own id. Whether this server can also send live notes
  // (ASSISTANT_BRIDGE_URL) must not decide whether you can hear your own call.
  const phone = await request(f.handler, 'monitor-token', { callId: 'call-phone' });
  assert.equal(phone.code, 200, JSON.stringify(phone.data));
  assert.equal(phone.data.sessionId, 'call-call-phone');
  assert.match(phone.data.url, /\/monitor\/call-call-phone\?token=/);
});

test('warm starts the sleeping call services (relay and assistant), even with no warm-up address set', async () => {
  const seen = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (u) => { seen.push(String(u)); return { ok: true }; };
  try {
    const { wakeServices } = await import('../lib/phoneCalls.js');
    await wakeServices({ RELAY_WS_URL: 'wss://relay.test/stream', ASSISTANT_BRIDGE_URL: 'wss://assistant.test/stream' });
  } finally { globalThis.fetch = real; }
  assert.ok(seen.some((u) => u.startsWith('https://assistant.test')), seen.join(','));
  assert.ok(seen.some((u) => u.includes('relay.test')), seen.join(','));
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(app, /function warmCallServices\(\)/);
  assert.match(app, /document\.addEventListener\('visibilitychange'/);
});

test('monitor-token reports missing configuration honestly', async () => {
  const f = await setup({ OPENAI_API_KEY: 'test-only', PUBLIC_ASSISTANT_WS_URL: '' });
  const res = await request(f.handler, 'monitor-token', { callId: 'call-live' });
  assert.equal(res.code, 501);
  assert.match(res.data.error, /not set up/i);
});

test('monitor-token requires authentication and a call id', async () => {
  const f = await setup();
  assert.equal((await request(f.handler, 'monitor-token', { callId: 'call-live' }, { auth: false })).code, 401);
  assert.equal((await request(f.handler, 'monitor-token', {})).code, 400);
  assert.equal((await request(f.handler, 'monitor-token', { callId: 'call-live' }, { method: 'GET' })).code, 405);
});

test('plain ws:// URL is refused with a clear reason (HTTPS pages cannot open it)', async () => {
  const { handler, call } = await (async () => {
    const f = fixture();
    const api = await loadApi('api/calls.js', f.db || f, async () => ({ ok: true, json: async () => ({}) }), { ...ENV, PUBLIC_ASSISTANT_WS_URL: 'ws://assistant.test/stream' });
    return { handler: api.default, call: f };
  })();
  const res = await request(handler, 'monitor-token', { callId: 'call-live' });
  assert.equal(res.code, 501);
  assert.equal(res.data.code, 'insecure-url');
  assert.match(res.data.error, /wss:\/\//);
});

test('https:// shorthand is upgraded to wss://', async () => {
  const f = fixture();
  const api = await loadApi('api/calls.js', f.db || f, async () => ({ ok: true, json: async () => ({}) }), { ...ENV, PUBLIC_ASSISTANT_WS_URL: 'https://assistant.test/stream' });
  const res = await request(api.default, 'monitor-token', { callId: 'call-live' });
  assert.equal(res.code, 200);
  assert.match(res.data.url, /^wss:\/\/assistant\.test\/monitor\/call-42\?token=/);
});

test('missing secret and missing URL name the exact variable', async () => {
  const f = fixture();
  const noSecret = await loadApi('api/calls.js', f.db || f, async () => ({}), { ...ENV, ASSISTANT_BRIDGE_SECRET: '' });
  const r1 = await request(noSecret.default, 'monitor-token', { callId: 'call-live' });
  assert.equal(r1.data.code, 'missing-secret');
  const noUrl = await loadApi('api/calls.js', f.db || f, async () => ({}), { ...ENV, PUBLIC_ASSISTANT_WS_URL: '', ASSISTANT_BRIDGE_URL: '' });
  const r2 = await request(noUrl.default, 'monitor-token', { callId: 'call-live' });
  assert.equal(r2.data.code, 'missing-url');
});
