import test from 'node:test';
import assert from 'node:assert/strict';
import { sendCallNote, assistantHttpBase } from '../lib/callNote.js';

const env = { PUBLIC_ASSISTANT_WS_URL: 'wss://svc.onrender.com/stream', ASSISTANT_BRIDGE_SECRET: 's'.repeat(32) };

test('converts ws url to http base', () => {
  assert.equal(assistantHttpBase(env), 'https://svc.onrender.com');
});

test('posts note with bearer secret to the call session', async () => {
  let seen;
  const fetchImpl = async (url, opts) => { seen = { url, opts }; return { ok: true, status: 200 }; };
  const r = await sendCallNote({ platform_call_id: 'abc' }, 'hello', { env, fetchImpl });
  assert.equal(r.ok, true);
  assert.equal(seen.url, 'https://svc.onrender.com/calls/call-abc/note');
  assert.equal(seen.opts.headers.Authorization, `Bearer ${env.ASSISTANT_BRIDGE_SECRET}`);
  assert.deepEqual(JSON.parse(seen.opts.body), { text: 'hello' });
});

test('reports unsupported call, not-live and unreachable', async () => {
  assert.equal((await sendCallNote({}, 'x', { env })).ok, false);
  const notLive = await sendCallNote({ platform_call_id: 'a' }, 'x', { env, fetchImpl: async () => ({ ok: false, status: 409 }) });
  assert.match(notLive.error, /not live/);
  const down = await sendCallNote({ platform_call_id: 'a' }, 'x', { env, fetchImpl: async () => { throw new Error('x'); } });
  assert.match(down.error, /could not reach/);
});

import { callSessionId } from '../lib/callNote.js';
import { pcm16ToMulawSample, packFrame, parseFrame } from '../server/twilio-bridge.js';

test('session id: social uses provider id, phone uses calls.id only when bridged', () => {
  assert.equal(callSessionId({ platform: 'whatsapp', platform_call_id: 'w1', id: 'u' }, {}), 'call-w1');
  assert.equal(callSessionId({ platform: 'phone', id: 'u1', platform_call_id: 'CA1' }, {}), null);
  assert.equal(callSessionId({ platform: 'phone', id: 'u1' }, { ASSISTANT_BRIDGE_URL: 'wss://a.test/stream', ASSISTANT_BRIDGE_SECRET: 's' }), 'call-u1');
  assert.equal(callSessionId({ platform: 'phone', id: 'u1' }, { ASSISTANT_BRIDGE_URL: 'wss://a.test/stream', ASSISTANT_BRIDGE_SECRET: 's', TWILIO_VIA_PIPECAT: 'false' }), null);
});

test('mu-law encode round-trips against known G.711 values', () => {
  assert.equal(pcm16ToMulawSample(0), 0xff);
  assert.equal(pcm16ToMulawSample(32124), 0x80);
  assert.equal(pcm16ToMulawSample(-32124), 0x00);
});

test('ACAF frame pack/parse round trip', () => {
  const buf = packFrame({ type: 1, encoding: 2, sampleRate: 8000, sequence: 5, payload: Buffer.from([1, 2, 3]) });
  assert.equal(buf.length, 31);
  const f = parseFrame(buf);
  assert.deepEqual([f.type, f.encoding, f.sampleRate, [...f.payload]], [1, 2, 8000, [1, 2, 3]]);
});

import { readFileSync } from 'node:fs';
test('in-app voice path pins the Settings language for STT and replies', () => {
  const src = readFileSync(new URL('../api/assistant.js', import.meta.url), 'utf8');
  assert.match(src, /language,\s*\n\s*bytes: audioBytes/);
  // The system prompt (language rule included) is written by the brain (pipecat-service/app/brain.py);
  // the web app only passes the Settings language along.
  assert.match(src, /language: userLanguage/);
  const brain = readFileSync(new URL('../pipecat-service/app/brain.py', import.meta.url), 'utf8');
  assert.match(brain, /LANGUAGE: always reply in \{turn\.language\}/);
});
