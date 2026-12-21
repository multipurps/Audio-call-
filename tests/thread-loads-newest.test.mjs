// A conversation opened from Recent shows its newest messages, in order, and never hides behind one failing read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { database, loadApi, request } from './helpers.mjs';

const thread = (n) => Array.from({ length: n }, (_, i) => ({
  id: `m${i}`, user_id: 'user-1', session_id: 's1', role: 'user', content: `msg ${i}`, source: i % 2 ? null : 'text',
  created_at: new Date(Date.UTC(2026, 11, 1, 0, 0, i)).toISOString(),
}));

test('a long thread opens on its newest 200 messages, oldest first', async () => {
  const db = database({ assistant_messages: thread(260) });
  const { default: handler } = await loadApi('api/assistant.js', db);
  const r = await request(handler, 'messages', {}, { method: 'GET', query: { sessionId: 's1' } });
  assert.equal(r.code, 200);
  assert.equal(r.data.messages.length, 200);
  assert.equal(r.data.messages[0].content, 'msg 60');
  assert.equal(r.data.messages.at(-1).content, 'msg 259');
});

test('a failing filtered read falls back; if every read fails the user gets a plain sentence', async () => {
  const base = database({ assistant_messages: thread(5) });
  let calls = 0;
  const failing = (n) => ({ ...base, from(t) {
    const q = base.from(t);
    if (t !== 'assistant_messages') return q;
    return new Proxy(q, { get(target, key) {
      if (key === 'then') return (ok, bad) => { calls += 1; return Promise.resolve(calls <= n ? { data: null, error: { message: 'statement timeout', code: '57014' } } : undefined).then((v) => v ?? target.then(ok, bad), bad).then((v) => (v && v.error ? (ok ? ok(v) : v) : v)); };
      const v = target[key];
      return typeof v === 'function' ? (...a) => { const out = v.apply(target, a); return out === target ? new Proxy(target, this) : out; } : v;
    } });
  } });
  // first read fails -> the unfiltered read answers
  calls = 0;
  const { default: h1 } = await loadApi('api/assistant.js', failing(1));
  const ok = await request(h1, 'messages', {}, { method: 'GET', query: { sessionId: 's1' } });
  assert.equal(ok.code, 200);
  assert.equal(ok.data.messages.length, 5);
  // all three reads fail -> 500 with a plain message, never database text
  calls = 0;
  const { default: h3 } = await loadApi('api/assistant.js', failing(3));
  const bad = await request(h3, 'messages', {}, { method: 'GET', query: { sessionId: 's1' } });
  assert.equal(bad.code, 500);
  assert.match(bad.data.error, /Could not load this conversation/);
  assert.doesNotMatch(bad.data.error, /timeout|57014/);
});
