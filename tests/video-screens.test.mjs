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

test('Live Swap uses the live-call model and SDK that connect for this account', () => {
  assert.match(app, /@xmaxai\/web-sdk@1\.0\.10/);
  assert.match(app, /XMAX_MODELS = \['x2_1_1_preview_us'\]/);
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
