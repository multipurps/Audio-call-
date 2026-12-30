import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import vm from 'node:vm';

// In-memory Supabase query double: all writes execute synchronously at await,
// including conditional updates, so concurrent claim tests exercise the CAS.
// funded (default true): a user with no user_usage row is treated as someone who has already bought
// minutes, so the many tests that are about calls, lines or chat do not each need billing setup. The
// real rule is the opposite (no row = 0 minutes) and is tested with { funded: false }.
export function database(seed = {}, { funded = true } = {}) {
  const tables = structuredClone(seed);
  return { tables, from(table) {
    tables[table] ||= [];
    let mode = 'select', values, one = false, cap = Infinity, ordering, eqUser;
    const filters = [];
    const q = {
      select() { return q; },
      insert(value) { mode = 'insert'; values = value; return q; },
      update(value) { mode = 'update'; values = value; return q; },
      upsert(value) { mode = 'upsert'; values = value; return q; },
      delete() { mode = 'delete'; return q; },
      eq(key, value) { if (key === 'user_id') eqUser = value; filters.push((r) => r[key] === value); return q; },
      // SQL semantics: NULL <> 'x' is NULL, so PostgREST .neq() never matches NULL columns.
      neq(key, value) { filters.push((r) => r[key] !== undefined && r[key] !== null && r[key] !== value); return q; },
      // Minimal PostgREST .or(): supports `col.is.null`, `col.neq.x` and `col.eq.x` clauses.
      or(expr) {
        const clauses = String(expr).split(',').map((c) => c.split('.'));
        filters.push((r) => clauses.some(([col, op, ...rest]) => {
          const v = rest.join('.');
          if (op === 'is' && v === 'null') return r[col] === null || r[col] === undefined;
          if (op === 'neq') return r[col] !== undefined && r[col] !== null && String(r[col]) !== v;
          if (op === 'eq') return String(r[col]) === v;
          return false;
        }));
        return q;
      },
      gte(key, value) { filters.push((r) => r[key] >= value); return q; },
      gt(key, value) { filters.push((r) => r[key] > value); return q; },
      is(key, value) {
        // Postgres `IS NULL` matches both NULL and absent columns; the
        // in-memory rows use undefined for absent, so compare loosely for null.
        if (value === null) { filters.push((r) => r[key] == null); return q; }
        return q.eq(key, value);
      },
      not(key, op, value) { return q.neq(key, value); },
      in(key, values) { filters.push((r) => values.includes(r[key])); return q; },
      order(key, options) { ordering = { key, ...options }; return q; },
      limit(value) { cap = value; return q; },
      single() { one = true; return q; },
      maybeSingle() { one = true; return q; },
      then(ok, fail) {
        try {
          let rows = tables[table].filter((r) => filters.every((f) => f(r)));
          if (funded && table === 'user_usage' && mode === 'select' && eqUser !== undefined && !rows.length) {
            const row = { user_id: eqUser, call_minutes_used: 0, monthly_minute_limit: 60, bonus_minutes: 0 };
            tables[table].push(row);
            rows = [row];
          }
          if (mode === 'insert') {
            rows = (Array.isArray(values) ? values : [values]).map((value) => ({
              id: randomUUID(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
              ...(table === 'call_plans' ? { status: 'pending', expires_at: new Date(Date.now() + 86400000).toISOString() } : {}),
              ...(table === 'chat_sessions' ? { archived: false } : {}), ...value,
            }));
            tables[table].push(...rows);
          }
          if (mode === 'upsert') {
            const existing = tables[table].find((r) => r.user_id === values.user_id);
            if (existing) Object.assign(existing, values); else tables[table].push({ ...values });
            rows = [];
          }
          if (mode === 'update') rows.forEach((r) => Object.assign(r, values));
          if (mode === 'delete') tables[table] = tables[table].filter((r) => !rows.includes(r));
          if (ordering) rows.sort((a, b) => String(a[ordering.key]).localeCompare(String(b[ordering.key])) * (ordering.ascending === false ? -1 : 1));
          rows = rows.slice(0, cap);
          return Promise.resolve({ data: structuredClone(one ? rows[0] || null : rows), error: null }).then(ok, fail);
        } catch (err) { return Promise.reject(err).then(ok, fail); }
      },
    };
    return q;
  } };
}

// Chat now asks the one central brain (pipecat-service /brain/turn) instead of calling a model itself.
// Tests describe "what Luna answers" with their usual OpenAI-style fetcher; this stand-in brain turns a
// /brain/turn request into that same request, so those tests keep exercising the web app's own logic.
// The real brain (prompt, mood, hang-up decision) is covered by pipecat-service/tests/test_central_brain.py.
export function standInBrain(fetcher) {
  return async (url, init = {}) => {
    if (!String(url).startsWith('https://brain.test')) return fetcher(url, init); // tests that bring their own brain
    if (!String(url).endsWith('/brain/turn')) return { ok: true, status: 200, json: async () => ({}), text: async () => '{}' };
    const body = JSON.parse(init.body || '{}');
    const messages = body.mode === 'photo'
      ? [{ role: 'system', content: 'photo' }, { role: 'user', content: [{ type: 'text', text: body.caption || '' }, { type: 'image_url', image_url: { url: body.imageUrl } }] }]
      : [{ role: 'system', content: `BRAIN(${body.mode}) ${body.language}\n${body.memoryBlock || ''}\n${body.contactsList || ''}` }, ...(body.history || [])];
    const r = await fetcher('https://api.openai.com/v1/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'gpt-6-luna', messages, ...(body.mode === 'photo' ? {} : { response_format: { type: 'json_object' } }) }) });
    if (!r.ok) return r;
    const data = await r.json();
    const content = data?.choices?.[0]?.message?.content ?? '';
    const json = (o, status = 200) => ({ ok: status < 400, status, json: async () => o, clone() { return this; }, text: async () => JSON.stringify(o) });
    if (body.mode === 'photo') return json({ reply: content });
    let intent;
    try { intent = JSON.parse(content); } catch { const m = String(content).match(/\{[\s\S]*\}/); try { intent = JSON.parse(m[0]); } catch { intent = { action: 'reply', reply: content }; } }
    const last = [...(body.history || [])].reverse().find((h) => h.role === 'user')?.content || '';
    const reply = String(intent.reply || '');
    const endCall = /\[\[END_CALL\]\]/.test(reply) && !/\?\s*$/.test(last);
    intent.reply = reply.replace(/\[\[[A-Z_]+(?::[^\]]*)?\]\]/g, '').trim();
    intent.endCall = endCall;
    return json({ intent, emotionState: { primaryEmotion: 'neutral', secondaryEmotion: 'calm', intensity: 0.3, userAffect: 'neutral' }, model: 'gpt-6-luna', ms: 1 });
  };
}

export async function loadApi(file, db, fetcher, extraEnv = {}) {
  fetcher = standInBrain(fetcher);
  const context = vm.createContext({ console, URLSearchParams, Buffer, Date, Map, Set, AbortSignal,
    FormData, Blob, setTimeout, clearTimeout,
    fetch: fetcher, process: { env: { WHATSAPP_MAINTENANCE: 'off', OPENAI_API_KEY: 'test-only', SIGNALWIRE_SPACE: 'test.signalwire.com', SIGNALWIRE_PROJECT_ID: 'test-project',
      SIGNALWIRE_API_TOKEN: 'test-only', PUBLIC_APP_URL: 'https://example.test', PUBLIC_ASSISTANT_WS_URL: 'wss://brain.test/stream', ASSISTANT_BRIDGE_SECRET: 'b'.repeat(32), SUPABASE_SERVICE_ROLE_KEY: 'test-service-role-key', ...extraEnv } },
  });
  const cache = new Map();
  const builtins = new Map();
  async function loadBuiltin(specifier) {
    if (builtins.has(specifier)) return builtins.get(specifier);
    const ns = await import(specifier);
    const keys = Object.keys(ns);
    const module = new vm.SyntheticModule(keys, function () {
      for (const key of keys) this.setExport(key, ns[key]);
    }, { context, identifier: specifier });
    builtins.set(specifier, module);
    return module;
  }
  async function load(path) {
    if (cache.has(path)) return cache.get(path);
    // Cache the in-flight promise so modules shared by two importers (a diamond
    // dependency) are fully linked before the second importer receives them.
    const pending = loadUncached(path);
    cache.set(path, pending);
    return pending;
  }
  async function loadUncached(path) {
    let module;
    if (path.endsWith('/supabaseAdmin.js')) {
      module = new vm.SyntheticModule(['getServiceClient', 'getAuthedUserId'], function () {
        this.setExport('getServiceClient', () => db);
        this.setExport('getAuthedUserId', async (req) => req.headers?.authorization === 'Bearer test' ? 'user-1' : null);
      }, { context });
    } else {
      module = new vm.SourceTextModule(await readFile(path, 'utf8'), { context, identifier: path });
    }
    await module.link((specifier) => {
      if (specifier.startsWith('node:') || (!specifier.startsWith('.') && !specifier.startsWith('/'))) {
        return loadBuiltin(specifier);
      }
      return load(resolve(dirname(path), specifier));
    });
    return module;
  }
  const module = await load(resolve(file));
  await module.evaluate();
  return module.namespace;
}

export function response() {
  return { code: 200, data: null, status(code) { this.code = code; return this; }, json(data) { this.data = data; return this; } };
}
async function requestOnce(handler, action, body, { method, auth, query }) {
  const res = response();
  await handler({ method, headers: { authorization: auth ? 'Bearer test' : '' }, query: { action, ...query }, body }, res);
  return res;
}

// Behaves like the app: a chat call request is answered with the natural reply and a
// pendingCall token; the app shows the reply and then sends the token back, and only
// that second request places the call. By default this helper does what the app does,
// so tests describe the whole call. Pass completePending: false to stop after the reply
// (the returned response is then phase one, and `.second` is never made).
export async function request(handler, action, body = {}, { method = 'POST', auth = true, query = {}, completePending = true } = {}) {
  const first = await requestOnce(handler, action, body, { method, auth, query });
  if (completePending && action === 'send' && first.code === 200 && first.data?.pendingCall?.token) {
    const second = await requestOnce(handler, action, { pendingCallToken: first.data.pendingCall.token, sessionId: first.data.sessionId }, { method, auth, query });
    second.first = first;
    return second;
  }
  return first;
}
