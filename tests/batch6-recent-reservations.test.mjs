import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conversationRowText } from '../lib/conversationTitle.js';
import { reserveCallCredits, releaseCallReservation } from '../lib/creditReservation.js';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const css = read('styles.css');
const app = read('app.js');
const assistant = read('api/assistant.js');

test('no red underlay: swipe row margin inside wrap removed, delete pane hidden until swipe', () => {
  assert.match(css, /\.swipeWrap > \.swipeFront\{[^}]*margin-bottom:0/);
  assert.match(css, /\.swipeWrap > \.swipeDelete\{[^}]*visibility:hidden/);
  assert.match(css, /\.swipeWrap\.open > \.swipeDelete,\s*\.swipeWrap\.dragging > \.swipeDelete\{visibility:visible;\}/);
});

test('conversation rows: name first, preview subtitle, never duplicated', () => {
  assert.deepEqual(
    conversationRowText({ contact_name: 'Noah', title: 'Noah', call_label: 'Noah', preview: 'See you at 5' }),
    { primary: 'Noah', secondary: 'See you at 5' });
  const num = conversationRowText({ to_number: '+12132713439', call_label: '+12132713439', title: '+1 (213) 271-3439 Call Mathew on' });
  assert.equal(num.primary, '+12132713439');
  assert.notEqual(num.secondary, num.primary);
  assert.deepEqual(
    conversationRowText({ contact_name: 'Zeez', to_number: '+2348000000000', title: 'Zeez' }),
    { primary: 'Zeez', secondary: '+2348000000000' });
});

test('old conversations load: null-source rows included, call plans cannot 500 the thread, client retries', () => {
  assert.match(assistant, /source\.is\.null,source\.neq\.call/);
  assert.match(assistant, /call plans unavailable, serving thread without them/);
  assert.ok(!assistant.includes("Could not load call plans. Check that the call-plans migration"));
  assert.match(app, /One quiet retry/);
  assert.match(app, /chatRetryBtn/);
  assert.ok(!app.includes('Open it again from Recent to retry'));
});

// Minimal fake supabase for billing + reservations.
function fakeDb({ remaining = 10, reservations = [], missingTable = false } = {}) {
  const state = { reservations: [...reservations], seq: 0 };
  const chain = (table) => {
    const q = { table, filters: [], op: 'select', payload: null };
    const run = () => {
      if (table === 'user_usage') return { data: { call_minutes_used: 0, monthly_minute_limit: remaining, bonus_minutes: 0 }, error: null };
      if (table === 'credit_reservations') {
        if (missingTable) return { data: null, error: { message: 'relation "credit_reservations" does not exist' } };
        if (q.op === 'insert') {
          const row = { id: `r${++state.seq}`, released_at: null, call_id: null, expires_at: new Date(Date.now() + 35 * 60000).toISOString(), created_at: new Date().toISOString(), ...q.payload };
          state.reservations.push(row);
          return { data: row, error: null };
        }
        if (q.op === 'delete') {
          state.reservations = state.reservations.filter((r) => !q.filters.every(([k, v]) => r[k] === v));
          return { data: null, error: null };
        }
        if (q.op === 'update') {
          const hit = state.reservations.filter((r) => q.filters.every(([k, v]) => v === null ? r[k] == null : r[k] === v));
          hit.forEach((r) => Object.assign(r, q.payload));
          return { data: hit, error: null };
        }
        let rows = state.reservations.filter((r) => q.filters.every(([k, v, kind]) =>
          kind === 'gt' ? r[k] > v : v === null ? r[k] == null : r[k] === v));
        if (q.limitN) rows = rows.slice(0, q.limitN);
        return { data: rows, error: null };
      }
      return { data: [], error: null };
    };
    const api = {
      select: () => api, eq: (k, v) => { q.filters.push([k, v]); return api; },
      is: (k, v) => { q.filters.push([k, v]); return api; },
      gt: (k, v) => { q.filters.push([k, v, 'gt']); return api; },
      order: () => api, limit: (n) => { q.limitN = n; return api; },
      insert: (payload) => { q.op = 'insert'; q.payload = payload; return api; },
      update: (payload) => { q.op = 'update'; q.payload = payload; return api; },
      delete: () => { q.op = 'delete'; return api; },
      maybeSingle: async () => { const r = run(); return { data: Array.isArray(r.data) ? (r.data[0] ?? null) : r.data, error: r.error }; },
      single: async () => run(),
      then: (resolve) => resolve(run()),
    };
    return api;
  };
  return { state, from: chain, rpc: async () => ({ data: null, error: { message: 'not migrated' } }) };
}

test('reservations: concurrent call caps against unreserved balance', async () => {
  const db = fakeDb({ remaining: 10, reservations: [{ id: 'r0', user_id: 'u1', minutes_reserved: 10, released_at: null, call_id: 'c0', expires_at: new Date(Date.now() + 600000).toISOString() }] });
  const gate = await reserveCallCredits(db, 'u1');
  assert.equal(gate.ok, false);
  assert.match(gate.error, /other live call/);
});

test('reservations: first call reserves, release frees it', async () => {
  const db = fakeDb({ remaining: 10 });
  const gate = await reserveCallCredits(db, 'u1');
  assert.equal(gate.ok, true);
  assert.equal(gate.reservedMinutes, 10);
  assert.ok(gate.reservationId);
  await releaseCallReservation(db, { userId: 'u1' });
  const again = await reserveCallCredits(db, 'u1');
  assert.equal(again.ok, true);
});

test('reservations: missing 048 table = cap-only behaviour, no error', async () => {
  const db = fakeDb({ remaining: 5, missingTable: true });
  const gate = await reserveCallCredits(db, 'u1');
  assert.equal(gate.ok, true);
  assert.equal(gate.maxDurationSeconds, 300);
  assert.equal(gate.reservationId, null);
});

test('memory provenance + open threads wired', () => {
  const memories = read('api/memories.js');
  assert.match(memories, /provenance:/);
  assert.match(memories, /openThreads/);
  assert.match(app, /renderOpenThreads/);
  assert.match(app, /m\.provenance/);
});
