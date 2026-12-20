// A failed OAuth return (e.g. Google sign-in whose state expired while the
// user was doing 2-Step Verification) lands back on /index.html carrying
// error params in the query and/or hash:
//   ?error=access_denied&error_code=bad_oauth_state&error_description=...
//   #error=server_error&error_code=bad_oauth_state&error_description=...
// Without handling, the app just shows the signed-out screen (or worse, the
// user ends up on a hosting login page) and it reads as "Emysa is broken".
// Detect it, say what happened in human words, and let them tap Google again.

export function parseOAuthReturnError(search = '', hash = '') {
  const fromQuery = new URLSearchParams(String(search || '').replace(/^\?/, ''));
  const fromHash = new URLSearchParams(String(hash || '').replace(/^#/, ''));
  const get = (name) => fromQuery.get(name) || fromHash.get(name) || '';
  const code = get('error_code');
  const error = get('error');
  const description = get('error_description');
  if (!code && !error) return null;
  // Telegram's own return carries code+state, never error params, and a
  // successful Supabase return carries access_token/code — neither is here.
  const expired = code === 'bad_oauth_state' || /oauth state|state has expired|expired/i.test(description);
  return {
    code: code || error,
    expired,
    message: expired
      ? 'That sign-in link expired before it finished — this can happen if verification took a while. Tap Continue with Google to try again.'
      : 'Sign-in did not finish. Tap Continue with Google to try again, or sign in with your email and password.',
  };
}
