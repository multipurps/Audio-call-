import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isDeferred, defer, deferKey } from '../lib/firstRun.js';
import { relaySecretOk, clampRelayDuration } from '../lib/relayCallback.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const html = read('index.html');
const app = read('app.js');

test('first-run deferral is per user and per gate, and grants nothing', () => {
  const store = new Map();
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) };
  assert.equal(isDeferred(storage, 'setup', 'u1'), false);
  defer(storage, 'setup', 'u1');
  assert.equal(isDeferred(storage, 'setup', 'u1'), true);
  assert.equal(isDeferred(storage, 'paywall', 'u1'), false);
  assert.equal(isDeferred(storage, 'setup', 'u2'), false);
  assert.notEqual(deferKey('setup', 'u1'), deferKey('paywall', 'u1'));
  // Broken storage never traps or frees anyone.
  assert.equal(isDeferred({ getItem: () => { throw new Error('x'); } }, 'setup', 'u1'), false);
});

test('first run can be explored: skip setup, skip profile, explore past paywall, no auto-tutorial', () => {
  for (const id of ['lineSetupSkip', 'psSkip', 'addTimeExplore']) assert.ok(html.includes(`id="${id}"`), id);
  assert.match(app, /isDeferred\(localStorage, 'setup'/);
  assert.match(app, /isDeferred\(localStorage, 'paywall'/);
  assert.ok(!app.includes('maybeStartFirstCallTutorial();\n}'), 'tutorial no longer auto-starts on entry');
  assert.match(app, /Replay tutorial/);
});

test('home is people-first: your people before credits and call cards', () => {
  const people = html.indexOf('Your people');
  const credits = html.indexOf('dashBalanceWrap');
  const cards = html.indexOf('callCards');
  assert.ok(people > 0 && people < credits && credits < cards, `${people} ${credits} ${cards}`);
  assert.ok(!html.includes('What can Emysa do?'));
  assert.ok(!html.includes('data-action="schedule"') && !html.includes('data-action="followup"'));
  assert.ok(!html.includes('>Playground<'));
});

test('video card is honest while WhatsApp is paused and routes to preview', () => {
  assert.match(html, /WhatsApp video is paused — preview your avatar instead/);
  assert.match(app, /videoCallStart'\)\.addEventListener\('click', \(\) => \{[^}]*sheet-playground/s);
});

test('notifications inbox reads real announcements; recent chats visible', () => {
  assert.match(app, /from\('announcements'\)/);
  assert.ok(!html.includes('id="recentChatsList" class="hidden"'));
});

test('call settings show server defaults and switches are operable', () => {
  assert.match(html, /id="autoRetryToggle" role="switch" aria-checked="true"/);
  assert.match(html, /data-value="25" aria-pressed="true"/);
  assert.match(app, /aria-checked/);
  assert.match(app, /toggleSwitch\[role="switch"\]/);
});

test('relay secret is constant-time checked across known env names only', () => {
  const env = { RELAY_CALLBACK_SECRET: 's3cret', ASSISTANT_BRIDGE_SECRET: 'bridge' };
  assert.equal(relaySecretOk('s3cret', env), true);
  assert.equal(relaySecretOk('bridge', env), true);
  assert.equal(relaySecretOk('wrong', env), false);
  assert.equal(relaySecretOk('', env), false);
  assert.equal(relaySecretOk('s3cret', {}), false);
});

test('relay duration is clamped to what the call could have lasted', () => {
  const now = Date.parse('2026-12-20T12:00:00Z');
  const call = { created_at: '2026-12-20T11:58:00Z' }; // 120s ago
  assert.equal(clampRelayDuration(99999, call, now), 180);
  assert.equal(clampRelayDuration(90, call, now), 90);
  assert.equal(clampRelayDuration(99999, null, now), 1800);
  assert.equal(clampRelayDuration(-5, call, now), 0);
  assert.equal(clampRelayDuration('x', call, now), 0);
});

test('add-contact country defaults from the user own line', () => {
  assert.match(app, /setDefaultCountry/);
  assert.match(read('lib/phoneField.js'), /setDefaultCountry\(next\)/);
});
