import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');

test('a Playground billing row never opens the audio call screen', () => {
  assert.match(app, /c\.platform === 'playground'\) return;/, 'realtime INSERT handler skips it');
  assert.match(app, /c\.platform !== 'playground' && \['queued'/, 'resume-active-call skips it');
  assert.match(app, /deepLinked && deepLinked\.platform !== 'playground'/, 'deep links skip it');
});

test('Live Swap releases the camera and microphone it asked for, even when Xmax never started', () => {
  assert.match(app, /if \(!stream\) liveOwned = granted/);
  const stop = app.slice(app.indexOf('function stopLiveSwap()'), app.indexOf('function closeVideoCall()'));
  assert.match(stop, /if \(!vcXmax\) \{ releaseLiveOwned\(\); return; \}/);
  assert.match(app.slice(app.indexOf('function closeVideoCall()')), /stopLiveSwap\(\);/);
});

test('Live Swap uses the models Xmax keys support (X2.1, then X2.0), never the X2.1.1 preview', () => {
  assert.match(app, /46008/);
  assert.match(app, /46002/);
  assert.match(app, /XMAX_MODELS = \['x2_1', 'x2_0'\];/);
  assert.match(app, /xmaxNoModel\(e\) && tryNextModel\(\)/);
});

test('Live Swap uses SDK 1.1.5 and the X2.1 / X2.0 models Xmax says keys support', () => {
  assert.match(app, /@xmaxai\/web-sdk@1\.1\.5/);
  assert.match(app, /XMAX_MODELS = \['x2_1', 'x2_0'\]/);
});

test('Live Swap is not zoomed: full-FOV 3:4 camera, whole picture fitted into the model canvas, framing kept by the prompt', () => {
  assert.match(app, /aspectRatio: \{ ideal: 0\.75 \}/);
  assert.match(app, /Math\.min\(canvas\.width \/ vw, canvas\.height \/ vh\)/);
  assert.match(app, /Do not zoom in or crop/);
});

test('the Live Swap result is shown whole (contain), and the avatar view goes back to cover afterwards', () => {
  assert.match(app, /\$\('vcMain'\)\.style\.objectFit = 'contain'/);
  assert.match(app, /vm\.style\.objectFit = ''/);
});

test('manifest carries what PWABuilder asks for, and the service worker registers from the page itself', async () => {
  const m = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
  for (const k of ['id', 'description', 'lang', 'dir', 'categories', 'display_override', 'prefer_related_applications']) assert.ok(k in m, k);
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /serviceWorker\.register\('\/sw\.js'/);
});

test('avatar video call: the callee audio path is unlocked in the tap and falls back to the stream playing on screen', () => {
  const media = readFileSync(new URL('../wacalls-media.js', import.meta.url), 'utf8');
  assert.match(media, /prepareOutgoing\(\)/);
  assert.match(media, /function prepareAudio\(\) \{\s*PeerPlayout\.ensureAudio\(\);\s*Leg\.prepareOutgoing\(\);/);
  assert.match(media, /stopAudioCapture\(false\)/);
  assert.match(app, /flyEnsureAvatarAudio\(\)/);
  assert.match(app, /el\.srcObject\.getAudioTracks/);
});

test('listen-in never claims "Listening in" while the phone is holding the sound back', () => {
  // any tap resumes the shared context, including iOS "interrupted" (not only "suspended")
  assert.match(app, /appAudioCtx\.state !== 'running'\) appAudioCtx\.resume\(\)/);
  assert.match(app, /function watchMonitorSound\(mon\)/);
  assert.match(app, /Tap anywhere on the screen to hear the call/);
  // first audio only turns the pill to "Listening in" when the context is actually running
  assert.match(app, /ctx\.state === 'running'\) applyCallPill\(answeredCallPill/);
  assert.match(app, /watchMonitorSound\(mon\);/);
  assert.match(app, /clearTimeout\(mon\.soundTimer\)/);
});

test('every call starts listen-in by itself from an audio context unlocked by the first tap', () => {
  assert.match(app, /function unlockAppAudio\(type = 'ambient'\)/);
  // Opening or tapping around the app must mix with the person's music; only a call they want to hear takes the speaker.
  assert.match(app, /document\.addEventListener\(ev, \(\) => unlockAppAudio\(\), \{ capture: true/);
  assert.match(app, /unlockAppAudio\('playback'\); \/\/ a call the person wants to hear/);
  assert.match(app, /\['touchend', 'click', 'keydown'\]\.forEach/);
  assert.match(app, /autoListenIn\(callId\);/);
  assert.match(app, /armCallMonitor\(callId, appAudioCtx\)/);
  // the shared context is never closed with a monitor
  assert.match(app, /function closeMonitorCtx\(ctx\) \{ if \(ctx && ctx !== appAudioCtx\)/);
  assert.doesNotMatch(app, /mon\.ctx\?\.close\(\)/);
});
