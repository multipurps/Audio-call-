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
