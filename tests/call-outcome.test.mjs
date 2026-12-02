import test from 'node:test';
import assert from 'node:assert/strict';
import { describeCallEnd, describeDialRejection } from '../lib/callOutcome.js';

const d = (o) => describeCallEnd({ name: 'Sam', ...o });

test('busy vs declined vs rang out are told apart', () => {
  assert.match(d({ twilioStatus: 'busy', sipResponseCode: 486 }).summary, /line was busy/);
  assert.match(d({ twilioStatus: 'busy', sipResponseCode: 603 }).summary, /declined/);
  assert.match(d({ twilioStatus: 'no-answer' }).summary, /didn't answer, so no call was connected/);
});

test('voicemail is named and says the call was ended', () => {
  const r = d({ twilioStatus: 'completed', answeredBy: 'machine_start' });
  assert.equal(r.reason, 'voicemail');
  assert.match(r.summary, /voicemail.*ended the call/);
});

test('failed calls give the real reason, not a generic failure', () => {
  assert.match(d({ twilioStatus: 'failed', sipResponseCode: 404 }).summary, /doesn't exist/);
  assert.match(d({ twilioStatus: 'failed', errorCode: 21215 }).summary, /aren't available yet/);
  assert.match(d({ twilioStatus: 'failed', errorCode: 21219 }).summary, /aren't available yet/);
  assert.doesNotMatch(d({ twilioStatus: 'failed', errorCode: 99999 }).summary, /99999|code/i);
  assert.doesNotMatch(d({ twilioStatus: 'failed' }).summary, /provider code/);
  assert.match(d({ twilioStatus: 'failed' }).summary, /nothing rang/);
});

test('connected calls are left to the transcript summary', () => {
  const r = d({ twilioStatus: 'completed' });
  assert.equal(r.status, 'completed');
  assert.equal(r.summary, null);
});

test('user cancel is not called a failure of the number', () => {
  assert.match(d({ twilioStatus: 'canceled', byUser: true }).summary, /You ended the call/);
});

test('a refused dial request says why, not that the carrier could not connect', () => {
  // Plain words only: nothing a non-technical person cannot act on (no HTTP codes, tokens or provider text).
  assert.match(describeDialRejection({ status: 401 }).summary, /calling service is not working on our side/);
  assert.match(describeDialRejection({ status: 404 }).summary, /calling service is not working on our side/);
  assert.match(describeDialRejection({ status: 503 }).summary, /busy right now/);
  assert.match(describeDialRejection({ status: 422, code: 21219 }).summary, /aren't available yet/);
  const q = describeDialRejection({ status: 422, detail: 'Invalid  caller id' }).summary;
  assert.match(q, /check the number and try again/i);
  assert.doesNotMatch(q, /nothing rang|HTTP|Invalid|token|API/);
  for (const s of [401, 404, 429, 503, 422]) assert.doesNotMatch(describeDialRejection({ status: s, detail: 'x' }).summary, /HTTP|token|API|code \d/);
});

test('an ended call that reached voicemail is labelled Voicemail, not an error, and the screen follows the final summary', async () => {
  const { endedPillFor } = await import('../lib/callStatus.js');
  assert.equal(endedPillFor('no_answer', "Reached Noah's voicemail. I ended the call without leaving a message."), 'Voicemail');
  assert.notEqual(endedPillFor('failed', 'The call did not go through.'), 'Voicemail');
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../app.js', import.meta.url), 'utf8');
  assert.match(app, /followFinalOutcome\(callRow\.id, note, st, callRow\.outcome_summary\)/);
});
