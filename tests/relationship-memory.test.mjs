import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  personKey, isCompletedConversation, mergeRelationship, recordCompletedCall, loadRelationship,
  loadFamiliarity, planFamiliarityHint, planLead, isMissingTable,
} from '../lib/relationshipMemory.js';

const OWNER = 'owner-1';
const say = (...pairs) => pairs.map(([speaker, content]) => ({ speaker, content }));
const talked = say(['ai', 'Hey Bowale, quick one.'], ['caller', 'Yo, go on.']);

// A tiny in-memory stand-in for the Supabase client: just what relationshipMemory.js uses.
function fakeDb({ tables = {}, missing = [] } = {}) {
  const data = Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.map((r) => ({ ...r }))]));
  const builder = (table) => {
    const state = { filters: [], limit: null };
    const run = () => {
      if (missing.includes(table)) return { data: null, error: { code: '42P01', message: `relation "${table}" does not exist` } };
      let rows = (data[table] || []).filter((r) => state.filters.every((f) => f(r)));
      if (state.limit) rows = rows.slice(0, state.limit);
      return { data: rows.map((r) => ({ ...r })), error: null };
    };
    const api = {
      select: () => api,
      eq: (c, v) => { state.filters.push((r) => r[c] === v); return api; },
      in: (c, v) => { state.filters.push((r) => v.includes(r[c])); return api; },
      not: () => api,
      order: () => api,
      limit: (n) => { state.limit = n; return api; },
      upsert: async (row) => {
        if (missing.includes(table)) return { error: { code: '42P01', message: `relation "${table}" does not exist` } };
        const list = (data[table] ||= []);
        const i = list.findIndex((r) => r.user_id === row.user_id && r.person_key === row.person_key);
        if (i >= 0) list[i] = { ...list[i], ...row }; else list.push({ ...row });
        return { error: null };
      },
      then: (resolve) => resolve(run()),
    };
    return api;
  };
  return { from: builder, data };
}

const callRow = (over = {}) => ({
  id: 'call-1', user_id: OWNER, contact_id: 'c-bowale', to_number: '+2348012345678',
  status: 'completed', answered_at: '2026-12-10T10:00:00Z', created_at: '2026-12-10T09:59:00Z', duration_seconds: 95, ...over,
});

test('person key: contact id wins, else the digits of the number, else nothing', () => {
  assert.equal(personKey({ contactId: 'c1', toNumber: '+234 801 234 5678' }), 'c:c1');
  assert.equal(personKey({ toNumber: '+234 (801) 234-5678' }), 'n:2348012345678');
  assert.equal(personKey({ toNumber: '123' }), null);
});

test('only an answered, finished call where THEY spoke is a conversation', () => {
  assert.equal(isCompletedConversation(callRow(), talked), true);
  assert.equal(isCompletedConversation(callRow({ status: 'failed' }), talked), false);
  assert.equal(isCompletedConversation(callRow({ status: 'no_answer', answered_at: null, duration_seconds: 0 }), []), false);
  assert.equal(isCompletedConversation(callRow(), say(['ai', 'Hello? Hello?'])), false); // rang, they never spoke
  assert.equal(isCompletedConversation(callRow({ answered_at: null, duration_seconds: 0 }), talked), false);
});

test('first call with a person writes a count of one; a second completed call makes it two and keeps one rolling summary', async () => {
  const db = fakeDb();
  const one = await recordCompletedCall(db, callRow(), { summaryText: 'We talked about the Lagos trip.', summaryJson: { unresolved: ['Venue address'] }, transcript: talked, contactId: 'c-bowale', tone: 'casual', language: 'en' });
  assert.deepEqual(one, { status: 'saved', completed_calls: 1 });
  const two = await recordCompletedCall(db, callRow({ id: 'call-2', answered_at: '2026-12-20T10:00:00Z' }), { summaryText: 'He confirmed dinner on Friday.', summaryJson: { commitments: ['He will bring the venue address'] }, transcript: talked, contactId: 'c-bowale' });
  assert.deepEqual(two, { status: 'saved', completed_calls: 2 });
  const [row] = db.data.relationship_memory;
  assert.equal(row.person_key, 'c:c-bowale');
  assert.equal(row.completed_calls, 2);
  assert.equal(row.last_call_id, 'call-2');
  assert.equal(row.tone, 'casual'); // kept from the first call when the second says nothing
  assert.match(row.summary, /He confirmed dinner on Friday\. \| We talked about the Lagos trip\./);
  assert.ok(row.open_threads.includes('Venue address'));
});

test('the same call summarised twice is counted once', async () => {
  const db = fakeDb();
  const args = { summaryText: 'Caught up.', summaryJson: {}, transcript: talked, contactId: 'c-bowale' };
  await recordCompletedCall(db, callRow(), args);
  const again = await recordCompletedCall(db, callRow(), args);
  assert.equal(again.status, 'skipped');
  assert.equal(db.data.relationship_memory[0].completed_calls, 1);
});

test('a failed, unanswered or never-connected call is not written to the relationship', async () => {
  const db = fakeDb();
  for (const c of [callRow({ status: 'failed' }), callRow({ status: 'no_answer', answered_at: null, duration_seconds: 0 })]) {
    const r = await recordCompletedCall(db, c, { summaryText: "I couldn't connect.", summaryJson: {}, transcript: [], contactId: 'c-bowale' });
    assert.equal(r.reason, 'not-a-conversation');
  }
  assert.equal((db.data.relationship_memory || []).length, 0);
});

test('a person who is not a saved contact is remembered by their number', async () => {
  const db = fakeDb();
  await recordCompletedCall(db, callRow({ contact_id: null }), { summaryText: 'Quick hello.', summaryJson: {}, transcript: talked, contactId: null });
  assert.equal(db.data.relationship_memory[0].person_key, 'n:2348012345678');
  const rel = await loadRelationship(db, OWNER, { toNumber: '+234 801 234 5678' });
  assert.equal(rel.completed_calls, 1);
});

test('a missing migration never breaks the summary: writes and reads quietly do nothing', async () => {
  const db = fakeDb({ missing: ['relationship_memory'] });
  const r = await recordCompletedCall(db, callRow(), { summaryText: 'Caught up.', summaryJson: {}, transcript: talked, contactId: 'c-bowale' });
  assert.deepEqual(r, { status: 'skipped', reason: 'no-table' });
  assert.equal(await loadRelationship(db, OWNER, { contactId: 'c-bowale' }), null);
  assert.equal(isMissingTable({ code: 'PGRST205', message: "Could not find the table 'public.relationship_memory' in the schema cache" }), true);
});

test('diagnostics, retry words, secrets and long numbers never enter the memory', () => {
  const next = mergeRelationship(null, {
    summaryText: 'WhatsApp is not connected — link it in Profile first.', callId: 'c', callAt: 'now',
    summaryJson: { unresolved: ['relay returned 404', 'try again', 'pin 4821', 'account 0123456789012', 'Confirm the venue'], followups: [], commitments: [] },
  });
  assert.equal(next.summary, '');
  assert.deepEqual(next.open_threads, ['Confirm the venue']);
});

test('the rolling summary and open threads stay short', () => {
  let prev = null;
  for (let i = 0; i < 30; i += 1) prev = mergeRelationship(prev, { summaryText: `Call ${i}: ${'we talked about things '.repeat(8)}`, callId: `c${i}`, callAt: 'now', summaryJson: { unresolved: [`thread ${i}`] } });
  assert.ok(prev.summary.length <= 900);
  assert.ok(prev.open_threads.length <= 6);
  assert.equal(prev.completed_calls, 30);
  assert.match(prev.summary, /^Call 29/);
});

test('familiarity falls back to the owner\'s completed call history when the table has nothing', async () => {
  const db = fakeDb({ tables: { calls: [
    { id: 'a', user_id: OWNER, contact_id: 'c-bowale', status: 'completed', summary_status: 'completed', outcome_summary: 'I spoke with him about dinner.', created_at: '2026-12-01' },
  ] }, missing: ['relationship_memory'] });
  const fam = await loadFamiliarity(db, OWNER, { contactId: 'c-bowale' });
  assert.equal(fam.completed_calls, 1);
  assert.equal(fam.fromHistory, true);
  assert.equal(await loadFamiliarity(fakeDb({ missing: ['relationship_memory'] }), OWNER, { contactId: 'c-nobody' }), null);
});

test('another owner\'s row is never returned', async () => {
  const db = fakeDb({ tables: { relationship_memory: [{ user_id: 'someone-else', person_key: 'c:c-bowale', completed_calls: 9, summary: 'private' }] } });
  assert.equal(await loadRelationship(db, OWNER, { contactId: 'c-bowale' }), null);
});

test('the chat plan knows a returning contact is not a first call; a stranger is unchanged', () => {
  assert.equal(planLead(null, 'Bowale'), "I'll call Bowale.");
  assert.equal(planLead({ completed_calls: 0 }, 'Bowale'), "I'll call Bowale.");
  const known = planLead({ completed_calls: 3, tone: 'casual' }, 'Bowale');
  assert.match(known, /your usual relaxed check-in/);
  assert.match(known, /not a first call/);
  const hint = planFamiliarityHint({ completed_calls: 1, tone: 'formal', open_threads: ['Send the invoice'] }, 'Mr Ade');
  assert.match(hint, /already spoken with/);
  assert.match(hint, /never describe it as an introduction/);
  assert.match(hint, /Send the invoice/);
  assert.equal(planFamiliarityHint(null, 'x'), '');
});

test('wiring: summary save records the relationship; both planners use it; owner chat is not an input', () => {
  const session = readFileSync(new URL('../lib/callSession.js', import.meta.url), 'utf8');
  assert.match(session, /recordCompletedCall\(supabase, call,/);
  assert.match(session, /summary_status: 'completed' \}\)/); // memory comes after the summary is saved
  assert.ok(session.indexOf("summary_status: 'completed' })") < session.indexOf('recordCompletedCall(supabase, call,'));
  const assistant = readFileSync(new URL('../api/assistant.js', import.meta.url), 'utf8');
  assert.match(assistant, /planLead\(await loadFamiliarity\(/);
  const plans = readFileSync(new URL('../lib/callPlans.js', import.meta.url), 'utf8');
  assert.match(plans, /planFamiliarityHint\(familiarity, label\)/);
  const mem = readFileSync(new URL('../lib/relationshipMemory.js', import.meta.url), 'utf8');
  assert.ok(!/assistant_messages|chat_sessions/.test(mem), 'relationship memory never reads the owner chat');
});

test('the migration is additive, owner-scoped and safe to re-run', () => {
  const sql = readFileSync(new URL('../sql/049_relationship_memory.sql', import.meta.url), 'utf8');
  assert.match(sql, /create table if not exists relationship_memory/);
  assert.match(sql, /unique \(user_id, person_key\)/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /auth\.uid\(\) = user_id/);
  assert.ok(!/drop table|delete from/i.test(sql));
});
