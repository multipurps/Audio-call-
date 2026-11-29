import test from 'node:test';
import assert from 'node:assert/strict';
import { mintFalToken, lucyRoute } from '../lib/lucy.js';

const mkRes = () => { const r = { code: 0, body: null, status(c) { r.code = c; return r; }, json(b) { r.body = b; return r; } }; return r; };

test('mintFalToken accepts a JSON-string body and sends the app name', async () => {
  let sent;
  const fetchImpl = async (url, init) => { sent = { url, init }; return { ok: true, status: 200, text: async () => '"abc.def"' }; };
  assert.equal(await mintFalToken({ falKey: 'k', fetchImpl }), 'abc.def');
  assert.match(sent.init.body, /decart\/lucy-2-5\/realtime/);
  assert.equal(sent.init.headers.Authorization, 'Key k');
});

test('lucyRoute: token needs FAL_KEY; describe without a Groq key returns an empty description', async () => {
  const r1 = mkRes();
  await lucyRoute({ method: 'POST', body: { op: 'token' } }, r1, null, 'u', { env: {} });
  assert.equal(r1.code, 400);
  const r2 = mkRes();
  await lucyRoute({ method: 'POST', body: { op: 'describe', imageUrl: 'https://x/y.png' } }, r2, null, 'u', { env: {} });
  assert.equal(r2.body.description, '');
});
