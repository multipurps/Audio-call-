// The non-negotiable call experience: while Emysa calls on the user's behalf,
// the user hears BOTH the callee and the AI audio live, and sees the transcript
// at the same time. These source-level checks lock that wiring in so a cleanup
// batch cannot silently remove one leg of it. They assert behaviour-bearing
// hooks, not formatting.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const app = read('app.js');

test('listen-in starts by itself on every call screen', () => {
  assert.match(app, /autoListenIn\(callId\)/, 'call screen must auto-start listen-in');
  assert.match(app, /function autoListenIn\(/, 'autoListenIn must exist');
  assert.match(app, /monitor-token/, 'listen-in must mint a per-call monitor token');
});

test('callee and Emysa audio play on separate monitor lanes', () => {
  // Two lanes (1 = caller, 2 = Emysa), each its own timeline, so the two
  // real-time streams mix instead of queueing one after the other.
  assert.match(app, /lanes\s*=\s*\{[\s\S]*?1:\s*\{[\s\S]*?2:\s*\{/, 'monitor must keep caller and Emysa lanes apart');
  const monitor = read('pipecat-service/app/monitor.py');
  assert.match(monitor, /DIRECTION_CALLER\s*=\s*1/);
  assert.match(monitor, /DIRECTION_EMYSA\s*=\s*2/);
});

test('transcript is pushed live over the socket, with polling as fallback', () => {
  assert.match(app, /type === 'transcript'/, 'transcript turns must arrive over the socket');
  assert.match(app, /setInterval\(pollTranscript/, 'call-row polling fallback must remain');
  assert.match(app, /showLine\(/, 'transcript lines must render during the call');
});

test('muting listen-in is local only and never mutes Emysa to the callee', () => {
  assert.match(app, /Local monitor mute only/, 'the local-only mute contract must stay documented in code');
  const muteBlock = app.slice(app.indexOf('Local monitor mute only'), app.indexOf('Local monitor mute only') + 600);
  assert.match(muteBlock, /gain\.gain\.value = 0/, 'monitor mute zeroes the local gain');
  assert.doesNotMatch(muteBlock, /authedFetch|action=mute/, 'monitor mute must not call the server mute action');
});
