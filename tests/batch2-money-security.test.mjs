// Batch 2 (money & security): webhook fail-closed, credit-bounded call cap,
// rate limiting, OAuth expired-state return, app_secrets migration.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { webhookToken, checkWebhookToken, guardTelnyxWebhook } from '../lib/telephony.js';
import { callCapSeconds, minutesGate, MAX_CALL_SECONDS } from '../lib/billing.js';
import { checkRateLimit, guardRateLimit, resetRateLimits, RATE_LIMITS } from '../lib/rateLimit.js';
import { parseOAuthReturnError } from '../lib/oauthReturn.js';

const ENV = { TELEPHONY_PROVIDER: 'telnyx', TELNYX_API_KEY: 'KEY-test' };
const mkRes = () => {
  const r = { code: 0, body: null, headers: {},
    status(c) { r.code = c; return r; },
    send(b) { r.body = b; return r; },
    json(b) { r.body = b; return r; },
    setHeader(k, v) { r.headers[k] = v; } };
  return r;
};
const quiet = { warn() {} };

// ---- 1. Webhooks fail closed ------------------------------------------------

test('webhook: correct per-call token passes, bad/missing token is rejected by default', () => {
  const token = webhookToken('call:abc', ENV);
  assert.equal(checkWebhookToken('call:abc', token, ENV).ok, true);
  assert.equal(checkWebhookToken('call:abc', 'nope', ENV).ok, false);
  assert.equal(checkWebhookToken('call:abc', '', ENV).ok, false);
  const good = { query: { t: token }, url: '/api/calls-status?t=x' };
  const bad = { query: { t: 'nope' }, url: '/api/calls-status?t=nope' };
  assert.equal(guardTelnyxWebhook(good, mkRes(), 'call:abc', ENV, quiet), true, 'legitimate carrier callback passes with no env flag set');
  const r = mkRes();
  assert.equal(guardTelnyxWebhook(bad, r, 'call:abc', ENV, quiet), false, 'default mode rejects, not warns');
  assert.equal(r.code, 403);
});

test('webhook: no secret configured fails closed; warn/off are explicit opt-ins only', () => {
  assert.equal(checkWebhookToken('call:abc', 'anything', {}).ok, false, 'missing secret must not skip verification');
  const req = { query: { t: 'x' }, url: '/api/calls-status' };
  assert.equal(guardTelnyxWebhook(req, mkRes(), 'call:abc', {}, quiet), false);
  assert.equal(guardTelnyxWebhook(req, mkRes(), 'call:abc', { WEBHOOK_VALIDATION: 'warn' }, quiet), true);
  assert.equal(guardTelnyxWebhook(req, mkRes(), 'call:abc', { WEBHOOK_VALIDATION: 'off' }, quiet), true);
  assert.equal(guardTelnyxWebhook(req, mkRes(), 'call:abc', { ...ENV, WEBHOOK_VALIDATION: 'enforc' }, quiet), false, 'a typo fails closed');
});

// ---- 2. Credit-bounded call cap ----------------------------------------------

test('credit cap: 1 credit is 60 audio seconds, never the flat 30 minutes', () => {
  assert.equal(callCapSeconds({ remaining: 1 }), 60);
  assert.equal(callCapSeconds({ remaining: 15 }), 900);
  assert.equal(callCapSeconds({ remaining: 500 }), MAX_CALL_SECONDS, 'global ceiling still applies');
  assert.equal(callCapSeconds({ remaining: 0 }), 0);
  assert.equal(callCapSeconds(null), 0);
});

test('credit cap: video costs 2 credits a minute and fractional balances floor', () => {
  assert.equal(callCapSeconds({ remaining: 2 }, { isVideo: true }), 60);
  assert.equal(callCapSeconds({ remaining: 1 }, { isVideo: true }), 30);
  assert.equal(callCapSeconds({ remaining: 1.5 }), 90);
  assert.equal(callCapSeconds({ remaining: 0.4 }), 24);
});

test('minutesGate surfaces the cap and still fails closed on unreadable/empty balance', () => {
  assert.deepEqual(minutesGate({ remaining: 3 }), { ok: true, maxDurationSeconds: 180 });
  assert.equal(minutesGate(null).ok, false);
  assert.equal(minutesGate({ remaining: 0 }).ok, false);
});

// ---- 3. app_secrets migration -------------------------------------------------

test('app_secrets migration creates the table idempotently with RLS and no public access', () => {
  const sql = readFileSync(new URL('../sql/047_app_secrets.sql', import.meta.url), 'utf8');
  assert.match(sql, /create table if not exists app_secrets/);
  assert.match(sql, /name text primary key/);
  assert.match(sql, /value text/);
  assert.match(sql, /updated_at timestamptz/);
  assert.match(sql, /alter table app_secrets enable row level security/);
  assert.match(sql, /revoke all on table app_secrets from anon, authenticated/);
  assert.doesNotMatch(sql, /create policy/i, 'no policies: deny-all for anon/authenticated, service role only');
});

// ---- 4. Rate limiting ----------------------------------------------------------

test('rate limit: allows up to the limit, then refuses with a retry delay, per user', () => {
  resetRateLimits();
  const spec = { limit: 3, windowMs: 60_000 };
  const t0 = 1_000_000;
  assert.equal(checkRateLimit('call-place:u1', { ...spec, now: t0 }).ok, true);
  assert.equal(checkRateLimit('call-place:u1', { ...spec, now: t0 + 1 }).ok, true);
  assert.equal(checkRateLimit('call-place:u1', { ...spec, now: t0 + 2 }).ok, true);
  const refused = checkRateLimit('call-place:u1', { ...spec, now: t0 + 3 });
  assert.equal(refused.ok, false);
  assert.ok(refused.retryAfterMs > 0);
  assert.equal(checkRateLimit('call-place:u2', { ...spec, now: t0 + 3 }).ok, true, 'another user is unaffected');
  assert.equal(checkRateLimit('call-place:u1', { ...spec, now: t0 + 60_001 }).ok, true, 'window resets');
});

test('guardRateLimit writes a 429 with Retry-After only past the budget', () => {
  resetRateLimits();
  const limit = RATE_LIMITS['call-place'].limit;
  for (let i = 0; i < limit; i++) assert.equal(guardRateLimit(mkRes(), 'u9', 'call-place'), true);
  const r = mkRes();
  assert.equal(guardRateLimit(r, 'u9', 'call-place'), false);
  assert.equal(r.code, 429);
  assert.equal(r.body.code, 'rate-limited');
  assert.ok(Number(r.headers['Retry-After']) >= 1);
  assert.equal(guardRateLimit(mkRes(), 'u9', 'no-such-bucket'), true, 'unknown buckets never block');
});

// ---- 5. OAuth expired-state return ----------------------------------------------

test('oauth return: bad_oauth_state is detected in query or hash with a human message', () => {
  const q = parseOAuthReturnError('?error=access_denied&error_code=bad_oauth_state&error_description=OAuth+state+has+expired', '');
  assert.equal(q.expired, true);
  assert.match(q.message, /expired/i);
  assert.match(q.message, /Continue with Google/);
  const h = parseOAuthReturnError('', '#error=server_error&error_code=bad_oauth_state');
  assert.equal(h.expired, true);
});

test('oauth return: successful and unrelated returns are untouched', () => {
  assert.equal(parseOAuthReturnError('?code=abc&state=xyz', ''), null, 'Telegram return');
  assert.equal(parseOAuthReturnError('', '#access_token=abc&type=recovery'), null, 'successful Supabase return');
  assert.equal(parseOAuthReturnError('', ''), null);
  const other = parseOAuthReturnError('?error=access_denied', '');
  assert.equal(other.expired, false);
  assert.match(other.message, /did not finish/);
});
