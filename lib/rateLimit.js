// Lightweight per-user rate limiting for expensive authenticated endpoints
// (AI chat/transcribe/speak, call placement, playground, voice clone).
//
// Fixed-window counter in process memory. Serverless instances each keep
// their own window, so this is a generous abuse brake, not an exact quota:
// it stops a single account hammering paid providers from one instance,
// which is the spend risk that matters at Emysa's scale, without new infra.
// Limits are deliberately generous so legitimate use never sees a 429.

const buckets = new Map(); // key -> { count, resetAt }
const MAX_BUCKETS = 10000; // bound memory; oldest windows are dropped first

export function checkRateLimit(key, { limit, windowMs, now = Date.now() } = {}) {
  if (!key || !limit || !windowMs) return { ok: true, remaining: limit ?? 0, retryAfterMs: 0 };
  let bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    if (buckets.size >= MAX_BUCKETS) {
      for (const [k, v] of buckets) {
        if (now >= v.resetAt) buckets.delete(k);
        if (buckets.size < MAX_BUCKETS) break;
      }
      if (buckets.size >= MAX_BUCKETS) buckets.delete(buckets.keys().next().value);
    }
    bucket = { count: 0, resetAt: now + windowMs };
    buckets.set(key, bucket);
  }
  bucket.count += 1;
  if (bucket.count > limit) {
    return { ok: false, remaining: 0, retryAfterMs: Math.max(0, bucket.resetAt - now) };
  }
  return { ok: true, remaining: limit - bucket.count, retryAfterMs: 0 };
}

// Test hook: windows are process state, so suites reset between cases.
export function resetRateLimits() {
  buckets.clear();
}

// Per-action budgets (per user, per minute unless noted). Call placement is
// the tightest: nobody legitimately starts 10 calls a minute, and each one
// can spend telephony + voice-AI money. Chat/AI actions are far looser.
export const RATE_LIMITS = {
  'call-place': { limit: 10, windowMs: 60_000 },
  'ai-chat': { limit: 60, windowMs: 60_000 },
  'ai-media': { limit: 30, windowMs: 60_000 }, // transcribe / speak / image
  playground: { limit: 120, windowMs: 60_000 }, // includes 30s ticks
  'voice-clone': { limit: 10, windowMs: 60_000 },
  'link-start': { limit: 10, windowMs: 60_000 }, // WhatsApp/Telegram/Signal linking, number verify/rent
};

// Returns true when the request may proceed. On refusal it writes the 429
// itself (with Retry-After) and returns false.
export function guardRateLimit(res, userId, bucketName) {
  const spec = RATE_LIMITS[bucketName];
  if (!spec || !userId) return true;
  const result = checkRateLimit(`${bucketName}:${userId}`, spec);
  if (result.ok) return true;
  const retryAfterSecs = Math.max(1, Math.ceil(result.retryAfterMs / 1000));
  try { res.setHeader?.('Retry-After', String(retryAfterSecs)); } catch { /* header is a courtesy */ }
  res.status(429).json({
    error: 'Too many requests just now. Wait a moment and try again.',
    code: 'rate-limited',
    retryAfterSeconds: retryAfterSecs,
  });
  return false;
}
