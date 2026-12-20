// Batch 1 free UI/trust fixes: cookie choice, landing entry points, honest
// WhatsApp labelling, zoom, and the Recent pronoun grammar slip.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describeCallEnd } from '../lib/callOutcome.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('cookie banner offers Essential only alongside Accept and stores the choice', () => {
  const html = read('index.html');
  const app = read('app.js');
  assert.match(html, /id="cookieEssential"[^>]*>Essential only</);
  assert.match(html, /id="cookieOk"[^>]*>Accept</);
  assert.match(app, /choose\('essential'\)/);
  assert.match(app, /choose\('accept'\)/);
  assert.match(app, /choice === 'accept'.*askNotificationsOnInstall/s, 'notification ask stays on the accept path only');
});

test('landing page links into the app and has no dead footer anchors', () => {
  const home = read('home.html');
  assert.ok((home.match(/href="\/index\.html"/g) || []).length >= 3, 'header/menu/end/footer open links');
  assert.doesNotMatch(home, /href="#live-call"/, 'dead #live-call anchor is gone');
  assert.match(home, /href="#live-call-video"/);
  assert.match(home, /href="\/index\.html#terms"/);
  assert.match(home, /href="\/index\.html#privacy"/);
  assert.match(home, /WhatsApp \(paused\)/, 'WhatsApp is honestly labelled paused');
  assert.match(home, /WhatsApp calling is paused/);
  const app = read('app.js');
  assert.match(app, /location\.hash === '#terms'.*openSheet\('sheet-terms'\)/s);
  assert.match(app, /location\.hash === '#privacy'.*openSheet\('sheet-privacy'\)/s);
});

test('zoom is switched off on purpose (owner decision, 2026-12-20: the app never zooms)', () => {
  for (const f of ['index.html', 'admin/index.html', 'admin/call.html']) {
    assert.match(read(f), /user-scalable=no/, f);
  }
});

test('unnamed callee reads as They/their, never "them didn\'t answer"', () => {
  assert.match(describeCallEnd({ twilioStatus: 'no-answer' }).summary, /^They didn't answer/);
  assert.match(describeCallEnd({ twilioStatus: 'busy', sipResponseCode: 603 }).summary, /^They declined/);
  assert.match(describeCallEnd({ twilioStatus: 'busy' }).summary, /^Their line was busy/);
  assert.match(describeCallEnd({ twilioStatus: 'completed', answeredBy: 'machine_start' }).summary, /Reached their voicemail/);
  // A real name is untouched.
  assert.match(describeCallEnd({ twilioStatus: 'no-answer', name: 'Zeez' }).summary, /^Zeez didn't answer/);
});

test('mood menu host does not cancel the pointerdown its trigger needs', () => {
  const gk = read('glissekit.js');
  assert.doesNotMatch(gk, /host\.addEventListener\('pointerdown', \(e\) => e\.preventDefault\(\)\)/);
});
