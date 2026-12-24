import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('both push senders delete a device whose key is out of date', () => {
  assert.match(read('api/admin.js'), /isDeadSubscription\(err\)\) \{\s+removed\+\+/);
  assert.match(read('lib/summaryPush.js'), /isDeadSubscription\(err\)\) \{\s+await supabase/);
});

test('a WhatsApp link failure is logged with a Ref and never shows a bare "Not found"', () => {
  const s = read('api/social-calling.js');
  assert.match(s, /whatsapp step failed/);
  assert.match(s, /\(Ref \$\{status\}-\$\{ref\}\)/);
  assert.match(s, /\^not found\$/i);
});

test('the WhatsApp link checks the relay is awake first and the app retries while it wakes', () => {
  const s = read('api/social-calling.js');
  assert.equal((s.match(/await wacallsAwake\(\)/g) || []).length, 2);
  assert.match(s, /WhatsApp is waking up\. Wait about a minute/);
  assert.match(read('app.js'), /resp\.status === 503 && \/waking up\/i/);
});

test('a leftover Fly address in WACALLS_RELAY_URL is ignored; the Render relay is used', async () => {
  const { relayUrlFrom } = await import('../lib/wacallsClient.js');
  assert.equal(relayUrlFrom('https://wacalls.fly.dev'), 'https://wacalls-relay.onrender.com');
  assert.equal(relayUrlFrom('https://emysa-wacalls.fly.dev/'), 'https://wacalls-relay.onrender.com');
  assert.equal(relayUrlFrom(''), 'https://wacalls-relay.onrender.com');
  assert.equal(relayUrlFrom(undefined), 'https://wacalls-relay.onrender.com');
  assert.equal(relayUrlFrom('https://relay.test/'), 'https://relay.test');
});

test('minutes held for a WhatsApp/Telegram attempt are released when no call is dialled', () => {
  const s = read('api/assistant.js');
  assert.match(s, /const releaseHeld = async/);
  assert.ok((s.match(/await releaseHeld\(\)/g) || []).length >= 6);
  assert.match(s, /phase two reserves again/);
});

test('the chat message box is not trapped under the fade above the nav', () => {
  assert.match(read('styles.css'), /\.screen:not\(#screen-chat\)\{isolation:isolate;\}/);
});

test('leftover holds are released when the user has no live call', async () => {
  const { releaseStaleReservations } = await import('../lib/creditReservation.js');
  const make = (liveCalls) => {
    const updates = [];
    const chain = (table) => {
      const q = { _t: table, _f: [] };
      const api = {
        select: () => api, eq: () => api, in: () => api, gt: () => api, is: () => api,
        limit: () => Promise.resolve({ data: liveCalls, error: null }),
        update: (v) => { updates.push(v); return { eq: () => ({ is: () => ({ select: () => Promise.resolve({ data: [{ id: 'r1' }, { id: 'r2' }], error: null }) }) }) }; },
      };
      return api;
    };
    return { from: chain, updates };
  };
  const idle = make([]);
  assert.equal(await releaseStaleReservations(idle, 'u1'), 2);
  assert.equal(idle.updates.length, 1);
  const busy = make([{ id: 'c1' }]);
  assert.equal(await releaseStaleReservations(busy, 'u1'), 0);
  assert.equal(busy.updates.length, 0);
});

test('"Try again" can never become the purpose or the instructions of a call', () => {
  const s = read('api/assistant.js');
  assert.match(s, /const objectiveIsRetryWords = intent\.action !== 'retry' && Boolean\(intent\.objective\) && isRetryCommand\(intent\.objective\)/);
  assert.match(s, /objectiveIsRetryWords \? lastCallObjective/);
  assert.match(s, /isRetryCommand\(text\) \? lastInstructions : text\.trim\(\)/);
});
