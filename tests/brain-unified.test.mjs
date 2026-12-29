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
import { BRAIN, companionIdentity, assistantIdentity, bannedPhrases, stockAcknowledgements } from '../lib/brainCore.js';
import { buildSystemPrompt } from '../lib/appBrain.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const py = (code) => execFileSync('python3', ['-c', `import sys; sys.path.insert(0, ${JSON.stringify(path.join(root, 'pipecat-service'))})\n${code}`], { cwd: path.join(root, 'pipecat-service'), encoding: 'utf8' });

test('generated JS and Python copies match the single spec (run node scripts/build-brain.mjs)', () => {
  assert.equal(read('lib/brainCore.js'), renderJs());
  assert.equal(read('pipecat-service/app/brain_core.py'), renderPy());
});

test('chat/app brain uses the shared identity, banned phrases, stock reactions and vocal markers', () => {
  for (const isVoiceCall of [false, true]) {
    const p = buildSystemPrompt({ userLanguage: 'English', contactsList: '-', isVoiceCall });
    assert.ok(p.startsWith(companionIdentity()));
    assert.ok(p.includes(bannedPhrases()));
    for (const s of BRAIN.vocalMarkers.sounds) assert.ok(p.includes(`[${s}]`), s);
  }
  const call = buildSystemPrompt({ userLanguage: 'English', contactsList: '-', isVoiceCall: true });
  assert.ok(call.includes(stockAcknowledgements()));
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

test('no unused second persona prompt remains in the emotion engine', async () => {
  const m = await import('../lib/emotionEngine.js');
  assert.equal(m.buildEmysaPersonaPrompt, undefined);
  assert.equal(m.buildOutboundCallSystemPrompt, undefined);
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
