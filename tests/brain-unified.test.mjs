// One Emysa. Identity and style rules live in brain/emysa-brain.json and are compiled into
// both runtimes (Vercel JS, Render Python). These tests fail if the two copies drift, if a
// channel grows its own copy of the identity, or if a prompt stops using the shared rules.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { renderJs, renderPy } from '../scripts/build-brain.mjs';
import { BRAIN, assistantIdentity } from '../lib/brainCore.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const py = (code) => execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(root, 'pipecat-service'))})\n${code}`], { cwd: path.join(root, 'pipecat-service'), encoding: 'utf8' });

test('generated JS and Python copies match the single spec (run node scripts/build-brain.mjs)', () => {
  assert.equal(read('lib/brainCore.js'), renderJs());
  assert.equal(read('pipecat-service/app/brain_core.py'), renderPy());
});

test('the web app no longer builds prompts or runs a mood engine: those live only in the brain', () => {
  for (const gone of ['lib/appBrain.js', 'lib/emotionEngine.js', 'server/patter-relay.js']) {
    assert.equal(fs.existsSync(path.join(root, gone)), false, `${gone} is a second brain`);
  }
  const src = read('api/assistant.js');
  assert.match(src, /askBrain\(chatMessages\)/);
  assert.doesNotMatch(src, /buildSystemPrompt|formatEmotionStateBlock|appraiseTurn/);
});

test('the call brain (every phone/WhatsApp/Telegram/Signal call, GPT-Live and Inworld) uses the same rules', () => {
  const out = py(`
import json
from app.persona import DEFAULT_SYSTEM_PROMPT as d
from app import brain_core as b
from app.conversation_policy import AUTOMATIC_ACKNOWLEDGEMENTS as a
print(json.dumps({"banned": b.banned_phrases() in d, "stock": b.stock_acknowledgements() in d, "ack": list(a), "ident": b.assistant_identity()}))`);
  const r = JSON.parse(out);
  assert.equal(r.banned, true);
  assert.equal(r.stock, true);
  assert.deepEqual(r.ack, BRAIN.stockAcknowledgements);
  assert.equal(r.ident, assistantIdentity());
});

test('the in-app call prompt carries the shared identity', () => {
  const out = py(`
from app.conversation_policy import *
import app.conversation_policy as c
from app import brain_core as b
src = open(c.__file__).read()
print("brain_core.assistant_identity()" in src)`);
  assert.equal(out.trim(), 'True');
});

test('no channel keeps its own copy of the identity or the banned-phrase list', () => {
  const dirs = ['api', 'lib', 'server', 'server-social', 'pipecat-service/app'];
  const allowed = new Set(['lib/brainCore.js', 'pipecat-service/app/brain_core.py']);
  const needles = ['warm, emotionally observant', 'How can I assist you', 'Great question'];
  const offenders = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) {
      const rel = `${d}/${e.name}`;
      if (e.isDirectory()) { if (!['node_modules', '__pycache__'].includes(e.name)) walk(rel); continue; }
      if (!/\.(js|mjs|py)$/.test(e.name) || allowed.has(rel)) continue;
      const s = read(rel);
      for (const n of needles) if (s.includes(n)) offenders.push(`${rel}: ${n}`);
    }
  };
  dirs.forEach((d) => fs.existsSync(path.join(root, d)) && walk(d));
  assert.deepEqual(offenders, []);
});

test('adapters cannot override the identity: the spec is frozen and the name is fixed', () => {
  assert.throws(() => { 'use strict'; BRAIN.name = 'Other'; });
  assert.equal(BRAIN.name, 'Emysa');
});

test('boundary rules are part of the spec for every runtime', () => {
  assert.ok(Object.keys(BRAIN.boundaries).includes('contactIsolation'));
  const out = py('from app import brain_core as b; print(len(b.boundary_lines()))');
  assert.equal(Number(out.trim()), Object.keys(BRAIN.boundaries).length);
});

// ---- chat goes to the one brain, and only to the brain ------------------------------------------
import { database, loadApi, request } from './helpers.mjs';

function chatRig({ brain }) {
  const db = database({
    chat_sessions: [{ id: 'chat-1', user_id: 'user-1', title: 'Chat', archived: false }],
    assistant_messages: [], contacts: [], calls: [], call_plans: [],
    user_emotional_states: [{ user_id: 'user-1', contact_id: null, state_json: { primaryEmotion: 'calm', turnCount: 3 }, updated_at: new Date().toISOString() }],
  });
  const seen = [];
  const fetcher = async (url, init = {}) => {
    seen.push({ url: String(url), body: init.body ? JSON.parse(init.body) : null, auth: init.headers?.Authorization });
    if (String(url).endsWith('/brain/turn')) return brain(JSON.parse(init.body));
    throw new Error(`a chat turn must not call anything but the brain: ${url}`);
  };
  return { db, seen, fetcher };
}
const ok = (data) => ({ ok: true, status: 200, json: async () => data, clone() { return this; } });
const ENV = { PUBLIC_ASSISTANT_WS_URL: 'wss://brain.example/stream', ASSISTANT_BRIDGE_SECRET: 'b'.repeat(32) };

test('a chat turn sends its input and context to the brain and stores the mood the brain returns', async () => {
  const r = chatRig({ brain: () => ok({ intent: { action: 'reply', reply: 'Hey you.' }, emotionState: { primaryEmotion: 'warm', turnCount: 4 }, model: 'gpt-6-luna' }) });
  const { default: handler } = await loadApi('api/assistant.js', r.db, r.fetcher, ENV);
  // loadApi wraps fetch with a stand-in for brain.test only; point at the real URL shape instead
  const res = await request(handler, 'send', { text: 'hello there', sessionId: 'chat-1' });
  assert.equal(res.code, 200, JSON.stringify(res.data));
  const turn = r.seen.find((c) => c.url.endsWith('/brain/turn'));
  assert.ok(turn, 'the brain was asked');
  assert.equal(turn.url, 'https://brain.example/brain/turn');
  assert.equal(turn.auth, `Bearer ${'b'.repeat(32)}`);
  assert.equal(turn.body.history.at(-1).content, 'hello there');
  assert.equal(turn.body.emotionState.primaryEmotion, 'calm', 'the stored mood blob is passed through untouched');
  assert.equal(r.db.tables.user_emotional_states[0].state_json.primaryEmotion, 'warm', 'the brain\'s new mood is what gets stored');
  assert.deepEqual(r.seen.filter((c) => !c.url.endsWith('/brain/turn')), [], 'no other model was asked');
});

test('when the brain is asleep the user is told plainly, nothing is answered by another model, and the message is not kept', async () => {
  const r = chatRig({ brain: () => ({ ok: false, status: 503, json: async () => ({}), clone() { return this; } }) });
  const { default: handler } = await loadApi('api/assistant.js', r.db, r.fetcher, ENV);
  const res = await request(handler, 'send', { text: 'hello there', sessionId: 'chat-1' });
  assert.equal(res.code, 503);
  assert.equal(res.data.code, 'BRAIN_WAKING');
  assert.match(res.data.error, /waking up/i);
  assert.equal(r.db.tables.assistant_messages.length, 0, 'the unanswered turn is taken back so the retry is not a duplicate');
  assert.deepEqual(r.seen.filter((c) => !c.url.endsWith('/brain/turn')), [], 'no fallback model');
});

test('the Node phone relay asks the same brain for every reply', () => {
  const src = read('server/relay.js');
  assert.match(src, /askBrainCall\(/);
  assert.doesNotMatch(src, /createChatCompletion|appraiseTurn/);
});
