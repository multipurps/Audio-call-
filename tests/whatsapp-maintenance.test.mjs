// WhatsApp is under maintenance: every way in says so, on the phone and on the server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { whatsappUnderMaintenance, WHATSAPP_MAINTENANCE_MESSAGE } from '../lib/whatsappMaintenance.js';
import { availableChannels } from '../lib/phoneLines.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const app = read('app.js');
const social = read('api/social-calling.js');
const assistant = read('api/assistant.js');

test('maintenance is off unless the switch is set to on', () => {
  assert.equal(whatsappUnderMaintenance({}), false);
  assert.equal(whatsappUnderMaintenance({ WHATSAPP_MAINTENANCE: 'on' }), true);
  assert.equal(whatsappUnderMaintenance({ WHATSAPP_MAINTENANCE: 'off' }), false);
  assert.match(WHATSAPP_MAINTENANCE_MESSAGE, /under maintenance/i);
});

function fakeDb() {
  const rows = { whatsapp_accounts: { status: 'connected' }, telegram_accounts: { status: 'connected' } };
  const q = (t) => ({ select: () => q(t), eq: () => q(t), maybeSingle: async () => ({ data: rows[t] || null }), limit: () => q(t), order: () => q(t), in: () => q(t), is: () => q(t), then: (r) => r({ data: [], error: null }) });
  return { from: (t) => q(t) };
}

test('a linked WhatsApp account does not count as a usable line while under maintenance', async () => {
  const before = process.env.WHATSAPP_MAINTENANCE;
  process.env.WHATSAPP_MAINTENANCE = 'on';
  try {
    const channels = await availableChannels(fakeDb(), 'u1');
    assert.equal(channels.whatsapp, false);
    assert.equal(channels.telegram, true);
  } finally {
    if (before === undefined) delete process.env.WHATSAPP_MAINTENANCE; else process.env.WHATSAPP_MAINTENANCE = before;
  }
  const back = await availableChannels(fakeDb(), 'u1');
  assert.equal(back.whatsapp, true);
});

test('the server refuses every WhatsApp action and WhatsApp call with 503', () => {
  assert.match(social, /startsWith\('whatsapp-'\)/);
  assert.match(social, /req\.body\?\.platform === 'whatsapp'/);
  assert.match(social, /res\.status\(503\)\.json\(\{ error: WHATSAPP_MAINTENANCE_MESSAGE/);
  assert.match(assistant, /callChannel === 'whatsapp' && whatsappUnderMaintenance\(\)/);
  assert.match(assistant, /uiChannel === 'whatsapp' && whatsappUnderMaintenance\(\)/);
});

test('every WhatsApp door in the app shows the maintenance message', () => {
  assert.match(app, /const WHATSAPP_MAINTENANCE = false;/);
  // one capture-phase guard covers: Connect, Get code, the line picker, the call menu and the contact sheet
  for (const sel of ['#lineWaBtn', 'data-channel="whatsapp"', 'data-method="whatsapp"', '#whatsappConnectBtn', '#whatsappPhoneSubmitBtn']) {
    assert.ok(app.includes(sel), sel);
  }
  assert.match(app, /document\.addEventListener\('click'[\s\S]{0,300}stopImmediatePropagation/);
  // and the code paths behind them refuse too
  for (const fn of ['startVideoOnWhatsApp(contact) {\n  contactPickMode = null;\n  if (WHATSAPP_MAINTENANCE)',
    "beginPreCall(target, channel, mode = 'audio') {\n  if (WHATSAPP_MAINTENANCE && channel === 'whatsapp')",
    'startWhatsappLink(attempt = 0) {\n  if (WHATSAPP_MAINTENANCE)']) assert.ok(app.includes(fn), fn);
  assert.match(app, /statusEl\.textContent = 'Under maintenance'/);
  // a saved WhatsApp line is never restored as the default
  assert.match(app, /saved === 'whatsapp' && !WHATSAPP_MAINTENANCE/);
});

test('WhatsApp is back for audio: video is paused with a plain message and never reaches the video call engine', () => {
  assert.match(app, /const WHATSAPP_VIDEO = false;/);
  assert.match(app, /startVideoOnWhatsApp\(contact\) \{[\s\S]{0,160}!WHATSAPP_VIDEO\) return whatsappVideoDown\(\)/);
  assert.match(app, /startFlyVideoCall\([^)]*\) \{[\s\S]{0,160}!WHATSAPP_VIDEO\) return whatsappVideoDown\(\)/);
  assert.match(app, /channel === 'whatsapp' && mode !== 'audio' && !WHATSAPP_VIDEO\) return whatsappVideoDown\(\)/);
});
