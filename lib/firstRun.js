// First-run deferral: a new user may explore Emysa (people, chat, contacts)
// before setting up a calling line or buying credits. Deferring never grants
// credits or a line — calls still refuse server-side until both exist — it
// only stops the gates re-appearing on every open. Setup stays reachable
// from Profile > Connected accounts and at the moment a call needs a line.
export const deferKey = (kind, userId) => `emysa_deferred_${kind}:${userId || 'anon'}`;

export function isDeferred(storage, kind, userId) {
  try { return storage?.getItem(deferKey(kind, userId)) === '1'; } catch { return false; }
}

export function defer(storage, kind, userId) {
  try { storage?.setItem(deferKey(kind, userId), '1'); } catch { /* private mode: gate returns next open, nothing breaks */ }
}
