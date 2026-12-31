import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const ids = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
const home = html.slice(html.indexOf('id="screen-home"'), html.indexOf('id="screen-chat"'));

test('every element app.js looks up by a literal id exists in index.html', () => {
  const createdAtRuntime = new Set(['miniToast']); // built by showToast()
  const missing = [...new Set([...app.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)].map((m) => m[1]))].filter((id) => !ids.has(id) && !createdAtRuntime.has(id));
  assert.deepEqual(missing, []);
});

test('bottom nav is Home / Chat / Recent / Profile and every tab has a screen', () => {
  const nav = html.slice(html.indexOf('<nav id="tabBar"'), html.indexOf('</nav>'));
  const tabs = [...nav.matchAll(/data-tab="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(tabs, ['home', 'chat', 'recent', 'profile']);
  for (const tab of [...tabs, 'contacts']) assert.ok(ids.has(`screen-${tab}`), `screen-${tab}`);
});

test('Home keeps the agreed pieces and none of the removed ones', () => {
  for (const keep of ['Emysa', 'Your calls. Your people. Your voice.', 'Credits', 'Add credits', 'Avatar video', 'Audio call', 'WhatsApp video is paused', 'Avatar', 'Live Swap', 'Ask / find something', 'Import Chat', 'Your people']) {
    assert.ok(home.includes(keep), keep);
  }
  assert.deepEqual([...home.matchAll(/data-action="([a-z]+)"/g)].map((m) => m[1]), ['ask', 'import']); // schedule/follow-up chips removed: they only prefilled chat
  for (const gone of ['Things Emysa can handle', 'callsList', 'recentChatsList', 'Recent calls', 'contactsList', 'On your behalf', 'dashBehalfList', 'dashPeople"', 'What should Emysa handle?']) {
    assert.ok(!home.includes(gone), gone);
  }
});

test('the old Home is the Chat screen and the chat input bar follows the Chat tab only', () => {
  assert.ok(html.includes('id="homeIdleGreeting"') && html.indexOf('id="homeIdleGreeting"') > html.indexOf('id="screen-chat"'));
  assert.ok(css.includes('#screen-chat.active{display:flex'));
  assert.ok(!/#screen-home\.active\{display:flex/.test(css));
  assert.ok(app.includes("toggle('visible', name === 'chat')"));
  assert.ok(!html.includes('<div id="homeInputBar" class="visible">'));
});

test('top-right of Home is Notifications (not Profile) and opens its sheet', () => {
  assert.ok(home.includes('id="dashNotifBtn"') && home.includes('href="#ic-notifications"'));
  assert.ok(!home.includes('ic-settings') && !home.includes('dashSettingsBtn'));
  assert.ok(ids.has('sheet-notifications'));
  assert.ok(app.includes("openSheet('sheet-notifications')"));
});

test('Home is a static hero + services + standalone Recent row (no card box, no welcome text)', () => {
  assert.ok(css.includes('#screen-home{overflow:hidden'));
  const start = home.indexOf('aria-label="Recent"');
  const recent = home.slice(start, home.indexOf('</section>', start));
  assert.ok(recent.includes('id="dashPeopleRow"') && !recent.includes('dashCard'), 'the Recent row is a standalone people row, not inside a card');
  assert.ok(!/Welcome/i.test(home));
});

test('Profile tab shows a ring and the profile picture only while active', () => {
  assert.ok(/\.tabBtn\.active \.tabAvatarRing\{[^}]*box-shadow/.test(css));
  assert.ok(/\.tabAvatarRing img\{display:none/.test(css));
  assert.ok(app.includes('function setNavAvatar') && app.includes('loadNavAvatar();'));
});

test('every icon the new screens use is defined in the sprite', () => {
  const defined = new Set([...html.matchAll(/<symbol id="(ic-[a-z-]+)"/g)].map((m) => m[1]));
  const used = new Set([...html.matchAll(/href="#(ic-[a-z-]+)"/g)].map((m) => m[1]));
  assert.ok(used.size > 0);
  for (const id of used) assert.ok(defined.has(id), id);
});

test('Add time is a full page with stepper, price button and legal links (no old sheet)', () => {
  const page = html.slice(html.indexOf('id="addTimeScreen"'), html.indexOf('id="sheet-notifications"'));
  for (const id of ['addTimeClose', 'addTimeBig', 'addTimeMinus', 'addTimePlus', 'addTimeQty', 'addTimeBuy', 'addTimeTerms', 'addTimePrivacy']) assert.ok(page.includes(`id="${id}"`), id);
  assert.ok(page.includes('of call time'));
  assert.ok(!html.includes('id="addTimeDialog"'));
  assert.ok(!/valid for 30 days/i.test(page)); // expiry is not built, so the page must not promise it
  assert.ok(app.includes('Purchase ${labels.buy} ·'));
});

test('payment return page is in the PWA scope and never claims the payment succeeded', () => {
  const page = readFileSync(new URL('../pay-return.html', import.meta.url), 'utf8');
  assert.ok(page.includes('href="./index.html"'));
  assert.ok(!/payment (was )?successful|you have been charged|minutes (were )?added/i.test(page));
});

test('WhatsApp history UI: entry point per contact, chat text only ever set with textContent', () => {
  assert.ok(app.includes("history.onclick = (e) => { e.stopPropagation(); openContactMemory(c); }"));
  const block = app.slice(app.indexOf('// ---------- WhatsApp history -> reviewed memories'), app.indexOf('async function loadMemories()'));
  assert.ok(block.length > 3000);
  assert.ok(!/innerHTML|insertAdjacentHTML|outerHTML/.test(block), 'chat-derived text must never be parsed as HTML');
  for (const id of ['cmFile', 'cmConsent', 'cmAnalyze', 'cmList', 'cmPreviewText']) assert.ok(ids.has(id), id);
  // nothing is analysed without the consent box
  assert.ok(block.includes("Tick the box to let the chat text be analysed."));
});

test('Home: video card uses the avatar picture, audio card keeps the GIF, no GIF hero, credits wording, Avatar settings', () => {
  assert.ok(!home.includes('class="dashHero"') && !home.includes('dashHeroMedia" alt="" hidden fetchpriority="high" decoding="async">\n        <header'));
  const audio = home.slice(home.indexOf('id="audioCallCard"'), home.indexOf('aria-label="Your pictures"'));
  assert.ok(audio.includes('id="dashHeroMedia"'), 'the GIF is the audio card background');
  const video = home.slice(home.indexOf('id="videoCallCard"'), home.indexOf('id="audioCallCard"'));
  assert.ok(video.includes('id="videoCardBg"') && !video.includes('dashHeroMedia'));
  assert.ok(app.includes("contactPickMode = 'audio'"), 'audio Start call opens Contacts first');
  assert.ok(video.includes('Preview avatar'), 'video card honestly routes to avatar preview while WhatsApp is paused');
  assert.ok(app.includes("`${m} credit${m === 1 ? '' : 's'}`") && !/\$\{m\} minute/.test(app));
  assert.ok(html.includes('id="sheet-avatar"') && html.includes('id="avatarSettingsBtn"'));
  assert.ok(html.includes('<symbol id="ic-avatar" viewBox="0 0 16 16">') && html.includes('d="m 8 1 c -1.65625 0 -3 1.34375 -3 3'));
  assert.ok(app.includes("video_avatar_url") && app.includes("live_swap_url"));
});
