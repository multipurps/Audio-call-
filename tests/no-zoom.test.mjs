// The app never zooms: not by pinch, not by double tap, not by keyboard.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('every page locks the viewport scale and loads the pinch blocker', () => {
  for (const page of ['index.html', 'home.html', 'pay-return.html', 'admin/index.html', 'admin/call.html']) {
    const html = read(page);
    assert.match(html, /name="viewport"[^>]*maximum-scale=1[^>]*user-scalable=no/, page);
    assert.doesNotMatch(html, /maximum-scale=5/, page);
    assert.match(html, /noZoom\.js/, page);
  }
});

test('the blocker stops iOS pinch gestures, two-finger moves and desktop zoom keys', () => {
  const js = read('noZoom.js');
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) assert.ok(js.includes(ev), ev);
  assert.match(js, /touches\.length > 1/);
  assert.match(js, /e\.ctrlKey \|\| e\.metaKey/);
  assert.match(js, /passive: false/);
});

test('double tap zoom is off for every element', () => {
  assert.match(read('styles.css'), /\*\{[^}]*touch-action:manipulation/);
});
