import crypto from 'node:crypto';

// Add-time payments through Bachs (https://bachs.io). Hosted checkout only:
// card details never touch Emysa. Minutes are credited by a signed webhook
// (or by the app asking us to verify with Bachs when the user comes back),
// never by the browser saying "I paid".

// Server-side price list. The app only ever sends WHICH pack it wants (1 = the
// first pack, 2 = the second, ...), so a client can never choose its own price
// or minutes. Packs are explicit (minutes + total price), so any length can have
// any price, bulk discounts included.
//
// Default packs, in the currency below (Nigerian naira):
//   15 min 8,000 · 30 min 15,000 · 1 h 28,000 · 2 h 43,000 · 3 h 56,000 · 4 h 68,000 · 5 h 80,000
// To change them without a code change, set BACHS_PACKS in Vercel as
// "minutes:price,minutes:price,...", for example "30:15000,60:28000". A table
// that does not parse is ignored, never half used, so a typo cannot charge 0.
// The older BACHS_PRICES / BACHS_UNIT_* settings are no longer read.
// Currency: BACHS_CURRENCY (default NGN). Bachs minimums apply per currency
// (1000 for NGN).
export const DEFAULT_PACKS = [
  { minutes: 15, amount: 8000 },
  { minutes: 30, amount: 15000 },
  { minutes: 60, amount: 28000 },
  { minutes: 120, amount: 43000 },
  { minutes: 180, amount: 56000 },
  { minutes: 240, amount: 68000 },
  { minutes: 300, amount: 80000 },
];
export const DEFAULTS = { currency: 'NGN' };

export function getCurrency(env = process.env) {
  return String(env.BACHS_CURRENCY || DEFAULTS.currency).trim().toUpperCase();
}

function parsePacks(env) {
  if (!env.BACHS_PACKS) return null;
  const packs = String(env.BACHS_PACKS).split(',').map((part) => {
    const [m, a, extra] = part.split(':').map((v) => v.trim());
    return { minutes: Number(m), amount: Number(a), bad: extra !== undefined || m === '' || a === '' || a === undefined };
  });
  const ok = packs.length > 0 && packs.every((p) => !p.bad && Number.isInteger(p.minutes) && p.minutes > 0 && Number.isFinite(p.amount) && p.amount > 0)
    && new Set(packs.map((p) => p.minutes)).size === packs.length;
  return ok ? packs.map(({ minutes, amount }) => ({ minutes, amount })) : null;
}

// What the app shows and what the server will charge, in one place.
export function getPacks(env = process.env) {
  const list = parsePacks(env) || DEFAULT_PACKS;
  return {
    currency: getCurrency(env),
    packs: list.map((p) => ({ id: `p${p.minutes}`, minutes: p.minutes, amount: Number(p.amount).toFixed(2) })),
  };
}

// `quantity` is the 1-based position in the pack list. Returns the purchase the
// server will charge for, or null.
export function priceFor(quantity, env = process.env) {
  const { packs, currency } = getPacks(env);
  const n = Number(quantity);
  if (!Number.isInteger(n) || n < 1 || n > packs.length) return null;
  const pack = packs[n - 1];
  return { id: pack.id, quantity: n, minutes: pack.minutes, amount: pack.amount, currency };
}

// ---------- Premium plans ----------
// Fixed server-side prices (never taken from the client): months -> total price.
// Premium credits never expire; a free user's credits expire one month after they
// were last topped up (see sql/037). Percent off is measured against paying the
// 1-month price every month.
export const PLAN_PRICES = { 1: 15000, 3: 33000, 6: 60000, 12: 100000 };

export function planFor(months, env = process.env) {
  const m = Number(months);
  const total = PLAN_PRICES[m];
  if (!Number.isInteger(m) || !total) return null;
  return { id: `premium-${m}m`, months: m, minutes: 0, amount: total.toFixed(2), currency: getCurrency(env) };
}

export function planList(env = process.env) {
  const monthly = PLAN_PRICES[1];
  return Object.keys(PLAN_PRICES).map(Number).sort((a, b) => a - b).map((months) => ({
    months,
    amount: PLAN_PRICES[months],
    currency: getCurrency(env),
    percentOff: months === 1 ? 0 : Math.round((1 - PLAN_PRICES[months] / (monthly * months)) * 100),
  }));
}

export function premiumState(usage, nowMs = Date.now()) {
  const until = usage?.premium_until ? Date.parse(usage.premium_until) : NaN;
  const active = Number.isFinite(until) && until > nowMs;
  return { premium: active, premiumUntil: active ? new Date(until).toISOString() : null };
}

// Lets a free user's month-old credits lapse. Safe to call often; a database
// without sql/037 simply answers with an error that is ignored.
export async function expireFreeCredits(supabase, userId) {
  // Credits that come from a monthly limit (set in admin) lapse like any other credit: a month after they
  // were given, unless the person is premium. A limit has no date of its own, so it shares credit_expires_at;
  // a limit that has no date yet gets one a month from now. Bonus credits are handled by the database function.
  try {
    const { data: u } = await supabase.from('user_usage')
      .select('monthly_minute_limit, bonus_minutes, call_minutes_used, credit_expires_at, premium_until').eq('user_id', userId).maybeSingle();
    const limit = Number(u?.monthly_minute_limit ?? 0);
    const premium = u?.premium_until && Date.parse(u.premium_until) > Date.now();
    if (u && limit > 0 && !premium) {
      const exp = u.credit_expires_at ? Date.parse(u.credit_expires_at) : null;
      const hasBonus = Number(u.bonus_minutes ?? 0) > 0;
      if (!exp && !hasBonus) {
        await supabase.from('user_usage').update({ credit_expires_at: new Date(Date.now() + 30 * 86400000).toISOString() })
          .eq('user_id', userId).is('credit_expires_at', null);
      } else if (exp && exp <= Date.now()) {
        // Keep only what was already spent.
        const kept = Math.min(limit, Number(u.call_minutes_used ?? 0));
        await supabase.from('user_usage')
          .update({ monthly_minute_limit: kept, ...(hasBonus ? {} : { credit_expires_at: null }) })
          .eq('user_id', userId).eq('monthly_minute_limit', limit);
      }
    }
  } catch { /* leave the balance as it is */ }
  try { await supabase.rpc('expire_free_credits', { p_user: userId }); } catch { /* not migrated yet */ }
}

// New accounts start with NO minutes: only a purchase (or an admin credit) adds any. A person with no
// usage row has exactly 0, so this fallback must never be a positive number.
export const STARTING_MINUTES = 0;

export function remainingMinutes(usage) {
  const used = Number(usage?.call_minutes_used ?? 0);
  const limit = Number(usage?.monthly_minute_limit ?? STARTING_MINUTES) + Number(usage?.bonus_minutes ?? 0);
  return { used, limit, remaining: Math.max(0, limit - used) };
}

// Calls cost real money (telephony and voice AI), so if the balance cannot be read the call is NOT started.
// (Chat is different: it only skips the "no minutes" reply when the balance is unreadable, see api/assistant.js.)
export const MINUTES_CHECK_FAILED_MESSAGE = "We couldn't check your minutes just now. Please try again in a moment.";
// Hard ceiling for any single call, matching the voice engine's
// ASSISTANT_MAX_CALL_SECONDS default. A call may never run longer than the
// credits the user actually has: 1 credit = 1 audio minute, a video minute
// costs 2 credits (sql/046). Without this, 1 credit stretched to the flat
// 30-minute cap and the deficit was silently clamped to zero.
export const MAX_CALL_SECONDS = 1800;
export function creditsPerMinute(isVideo = false) {
  return isVideo ? 2 : 1;
}
// Talk seconds the remaining balance can pay for, capped at MAX_CALL_SECONDS.
// Floored: billing rounds talk time UP to whole minutes, so the cap must
// never promise a second the balance cannot cover.
export function callCapSeconds(left, { isVideo = false } = {}) {
  const remaining = Number(left?.remaining ?? 0);
  if (!Number.isFinite(remaining) || remaining <= 0) return 0;
  return Math.min(MAX_CALL_SECONDS, Math.floor((remaining * 60) / creditsPerMinute(isVideo)));
}

export function minutesGate(left, { isVideo = false } = {}) {
  if (!left) return { ok: false, status: 503, code: 'minutes-unchecked', error: MINUTES_CHECK_FAILED_MESSAGE };
  if (left.remaining <= 0) return { ok: false, status: 402, code: 'no-minutes', error: NO_MINUTES_MESSAGE };
  // maxDurationSeconds is the credit-bounded cap for this call. The voice
  // engine enforces the same bound from the balance (call_wrapup credit cap);
  // placement responses surface it so the app can show an honest limit.
  return { ok: true, maxDurationSeconds: callCapSeconds(left, { isVideo }) };
}

export async function minutesLeft(supabase, userId) {
  await expireFreeCredits(supabase, userId);
  const { data, error } = await supabase.from('user_usage').select('call_minutes_used, monthly_minute_limit, bonus_minutes').eq('user_id', userId).maybeSingle();
  return error ? null : remainingMinutes(data); // null = could not check: use minutesGate(), which refuses a call
}

export const NO_MINUTES_MESSAGE = "You're out of call minutes. Add time to keep calling.";

// Said in chat, without calling the AI model, to anyone who has no minutes: buy some first.
export const NO_MINUTES_CHAT_REPLY = "You don't have any minutes yet. Buy some first, then I can chat and place calls for you. Tap Add time on the Home screen to get minutes.";

export function bachsBaseUrl(env = process.env) {
  if (env.BACHS_API_URL) return String(env.BACHS_API_URL).replace(/\/+$/, '');
  return String(env.BACHS_API_KEY || '').startsWith('sk_sandbox_')
    ? 'https://sandbox-api.bachs.io'
    : 'https://api.bachs.io';
}

async function bachsRequest(method, path, { body, idempotencyKey, env = process.env, fetchImpl = fetch } = {}) {
  const apiKey = env.BACHS_API_KEY;
  if (!apiKey) throw new Error('payments are not configured yet');
  const headers = { Accept: 'application/json', 'User-Agent': 'emysa-billing/1.0', Authorization: `Bearer ${apiKey}` };
  if (body) headers['Content-Type'] = 'application/json';
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const resp = await fetchImpl(`${bachsBaseUrl(env)}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const text = await resp.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = null; }
  if (!resp.ok) {
    const err = new Error(data?.message || data?.error?.message || `Bachs request failed (${resp.status})`);
    err.status = resp.status;
    err.detail = (text || '').slice(0, 300); // Bachs' own explanation, for the server log only (never sent to the browser)
    throw err;
  }
  return data;
}

export function createCheckoutSession(input, opts = {}) {
  const { pack, reference, customer, successUrl, cancelUrl, userId } = input;
  return bachsRequest('POST', '/v1/checkout-sessions', {
    ...opts,
    idempotencyKey: reference,
    body: {
      reference,
      customer,
      success_url: successUrl,
      cancel_url: cancelUrl,
      expires_in_minutes: 60,
      pricing: { currency: pack.currency, amount: pack.amount, price_type: 'fixed' },
      metadata: { app: 'emysa', user_id: userId, pack_id: pack.id, minutes: pack.minutes },
    },
  });
}

export function getCheckout(checkoutId, opts = {}) {
  return bachsRequest('GET', `/v1/checkout-sessions/${encodeURIComponent(checkoutId)}`, opts);
}

// Bachs signs "{timestamp}.{rawBody}" with HMAC-SHA256 (hex) using the
// endpoint's signing secret, sent as X-Bachs-Signature / X-Bachs-Timestamp.
export function verifyWebhookSignature(rawBody, headers, secret, { toleranceSeconds = 300, nowMs = Date.now() } = {}) {
  if (!secret) return false;
  const signature = String(headers['x-bachs-signature'] || '').trim();
  const timestamp = String(headers['x-bachs-timestamp'] || '').trim();
  const ts = Number(timestamp);
  if (!signature || !timestamp || !Number.isFinite(ts)) return false;
  if (Math.abs(Math.floor(nowMs / 1000) - Math.floor(ts)) > toleranceSeconds) return false;
  const expected = crypto.createHmac('sha256', secret).update(`${timestamp}.`).update(rawBody).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// Pulls the checkout id out of a webhook event without assuming one exact
// shape. The id is only used as a lookup key: the real state is always
// re-read from Bachs before any minutes are credited.
export function checkoutIdFromEvent(event) {
  const obj = event?.data ?? event?.object ?? {};
  return obj.checkout_id
    || (event?.entity_type === 'checkout' ? event.entity_id : null)
    || null;
}

export function eventType(event) {
  return String(event?.event_type || event?.type || '');
}

export function sameAmount(a, b) {
  return Number.isFinite(Number(a)) && Number.isFinite(Number(b)) && Math.abs(Number(a) - Number(b)) < 0.005;
}

// ---------- Purchase lifecycle ----------
//
// A purchase row is created `pending` the moment the user taps Add time, long
// before any money moves. "Confirming payment" on Home must only show while a
// payment is genuinely in flight, so the server decides that from what the
// provider reports plus how long the checkout has been open, never from the
// mere existence of a pending row (which is what used to leave it stuck).

// An unfinished checkout stops counting as "in progress" after this long. The
// provider keeps the checkout payable for 60 minutes, but a person who has not
// paid within 15 has left; the row stays creditable if they pay late.
export const PURCHASE_PROGRESS_MAX_MS = 15 * 60 * 1000;
// A payment the provider says is being processed (submitted, not yet settled)
// may legitimately take until the checkout itself expires.
export const PURCHASE_PROCESSING_MAX_MS = 60 * 60 * 1000;
// A row with no checkout id never reached the provider; give the request that
// is creating it a moment, then it is dead.
export const PURCHASE_NO_CHECKOUT_GRACE_MS = 2 * 60 * 1000;

// Provider checkout status -> what it means for the purchase.
//   paid        credit the minutes
//   expired / cancelled / failed   terminal, nothing was charged
//   processing  payment submitted, waiting for the provider to settle
//   open        checkout exists, nobody has paid
export function classifyCheckoutState(state) {
  const s = String(state || '').toUpperCase();
  if (s === 'COMPLETED') return 'paid';
  if (s === 'EXPIRED') return 'expired';
  if (s === 'CANCELLED' || s === 'CANCELED') return 'cancelled';
  if (['FAILED', 'DECLINED', 'REJECTED', 'ERROR'].includes(s)) return 'failed';
  if (s.includes('PROCESS')) return 'processing';
  return 'open';
}

// Whether "confirming payment" may show for a pending purchase right now.
export function purchaseInProgress({ checkoutClass, ageMs }) {
  if (checkoutClass === 'processing') return ageMs < PURCHASE_PROCESSING_MAX_MS;
  return ageMs < PURCHASE_PROGRESS_MAX_MS; // open, or the provider could not be reached
}
