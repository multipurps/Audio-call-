// Relay callback hardening (audit finding 6). The callback is
// server-to-server with a shared secret; several env names exist because
// mp-relay, WaCalls and the assistant service each grew their own. They all
// still work (breaking the live Telegram relay to rename a secret would be
// worse), but comparison is constant-time, and body-supplied facts are no
// longer trusted beyond what the matched call row supports.
import { timingSafeEqual } from 'node:crypto';

export const RELAY_SECRET_ENV = [
  'RELAY_CALLBACK_SECRET',
  'MP_RELAY_INTERNAL_SECRET',
  'SOCIAL_RELAY_INTERNAL_SECRET',
  'WACALLS_INTERNAL_SECRET',
  'ASSISTANT_BRIDGE_SECRET',
];

export function relaySecretOk(incoming, env = process.env) {
  if (!incoming || typeof incoming !== 'string') return false;
  const given = Buffer.from(incoming);
  return RELAY_SECRET_ENV.some((name) => {
    const secret = env[name];
    if (!secret) return false;
    const want = Buffer.from(String(secret));
    return want.length === given.length && timingSafeEqual(want, given);
  });
}

// A relay may report duration, but never more than the call could have
// lasted: capped at the global call ceiling and at wall-clock time since
// the row was created (+60s clock/reporting slack). Unknown row = no trust.
export function clampRelayDuration(durationSeconds, call, nowMs = Date.now()) {
  const reported = Number(durationSeconds);
  if (!Number.isFinite(reported) || reported <= 0) return 0;
  let cap = 1800;
  const created = call?.created_at ? new Date(call.created_at).getTime() : NaN;
  if (Number.isFinite(created)) cap = Math.min(cap, Math.max(0, Math.round((nowMs - created) / 1000) + 60));
  return Math.min(Math.round(reported), cap);
}
