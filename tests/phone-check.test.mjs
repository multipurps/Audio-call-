import test from 'node:test';
import assert from 'node:assert/strict';
import { phoneCheck } from '../lib/phoneCheck.js';

const env = { SIGNALWIRE_SPACE: 'x.signalwire.com', SIGNALWIRE_PROJECT_ID: 'p1', SIGNALWIRE_API_TOKEN: 't' };
const fakeFetch = (routes) => async (url) => {
  const hit = Object.entries(routes).find(([k]) => url.includes(k));
  const body = hit ? hit[1] : {};
  return { ok: true, status: 200, text: async () => JSON.stringify(body) };
};

test('phone check flags a FROM number that SignalWire does not own', async () => {
  const r = await phoneCheck({ env, appLines: ['+2348012345678'], fetchImpl: fakeFetch({
    '/IncomingPhoneNumbers': { incoming_phone_numbers: [{ phone_number: '+15550001111', capabilities: { voice: true } }] },
    '/OutgoingCallerIds': { outgoing_caller_ids: [] },
    '/Calls.json': { calls: [{ sid: 'CA1', to: '+1555', from: '+234', status: 'no-answer', duration: '0' }] },
  }) });
  assert.match(r.problems[0], /neither a number in this SignalWire project nor a verified caller ID/);
  assert.equal(r.recentCalls[0].status, 'no-answer');
});

test('phone check states plainly when the FROM number is only a verified caller ID', async () => {
  const r = await phoneCheck({ env, appLines: ['+2348012345678'], fetchImpl: fakeFetch({
    '/OutgoingCallerIds': { outgoing_caller_ids: [{ phone_number: '+2348012345678' }] },
  }) });
  assert.match(r.problems[0], /only a verified caller ID/);
  assert.equal(r.lines[0].verifiedCallerId, true);
});

test('phone check reports a clean setup when the number is owned with voice', async () => {
  const r = await phoneCheck({ env, appLines: ['+15550001111'], fetchImpl: fakeFetch({
    '/IncomingPhoneNumbers': { incoming_phone_numbers: [{ phone_number: '+15550001111', capabilities: { voice: true } }] },
  }) });
  assert.deepEqual(r.problems, []);
});

test('phone check says so when SignalWire is not configured', async () => {
  const r = await phoneCheck({ env: {}, appLines: [] });
  assert.equal(r.configured, false);
});

test('phone check does not cry wolf when SignalWire has completed calls from the number', async () => {
  const r = await phoneCheck({ env, appLines: ['+15305740633'], fetchImpl: fakeFetch({
    '/Calls.json': { calls: [{ sid: 'CA9', to: '+1804', from: '+15305740633', status: 'completed', duration: '11', answered_by: 'machine_start' }] },
  }) });
  assert.deepEqual(r.problems, []);
  assert.equal(r.recentCalls[0].answeredBy, 'machine_start');
});

test('phone check pulls SignalWire\'s own log for calls that did not complete', async () => {
  const r = await phoneCheck({ env, appLines: [], fetchImpl: async (url) => {
    const body = url.includes('/Calls.json') ? { calls: [{ sid: 'CA7', status: 'no-answer', from: '+1', to: '+2' }] }
      : url.includes('/api/voice/logs/CA7/events') ? { events: ['x'] } : url.includes('/api/voice/logs/CA7') ? { id: 'CA7', hangup: 'y' } : {};
    return { ok: true, status: 200, text: async () => JSON.stringify(body) };
  } });
  assert.equal(r.callDetail[0].sid, 'CA7');
  assert.match(r.callDetail[0].voiceLog, /hangup/);
  assert.match(r.callDetail[0].voiceEvents, /events/);
});
