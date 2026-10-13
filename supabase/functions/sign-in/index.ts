// Signs the owner in with a username and a password.
//
// Supabase signs in with an email; the app asks for a username. The mapping lives here, in
// a secret (`OWNER_USERNAME` → `OWNER_EMAIL`), so the email never reaches a browser. Every
// failure looks the same and takes the same path, so the answer never says whether a
// username exists: an unknown one is still sent to Supabase, as an address that has no
// account. What comes back is the first-factor session (aal1); the app then asks for the
// authenticator code, and the database lets nothing through below aal2.

import {
  ANON_KEY,
  OWNER_EMAIL,
  SUPABASE_URL,
  allowedOrigin,
  callerIp,
  corsHeaders,
  isOwnerName,
  json,
  mayTry,
  readFields,
} from '../_shared/guard.ts';

const NOT_THEM = 'Those details did not match.';

/**
 * A wrong password costs Supabase a hash comparison; an address with no account may not.
 * Every refusal is held to the same time, so how long it took says nothing either.
 */
const REFUSAL_MS = 900;
const hold = (since: number) =>
  new Promise((r) => setTimeout(r, Math.max(0, REFUSAL_MS - (Date.now() - since))));

Deno.serve(async (req) => {
  const started = Date.now();
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(req) });
  if (req.method !== 'POST' || !allowedOrigin(req)) return json(req, 403, { error: NOT_THEM });

  const fields = await readFields(req, ['username', 'password'] as const);
  if (!fields) return json(req, 400, { error: NOT_THEM });
  if (!(await mayTry(callerIp(req)))) {
    return json(req, 429, { error: 'Too many attempts. Wait a few minutes and try again.' });
  }

  const owner = await isOwnerName(fields.username);
  const email =
    owner && OWNER_EMAIL ? OWNER_EMAIL : `nobody-${crypto.randomUUID()}@invalid.example`;
  const refuse = async () => {
    await hold(started);
    return json(req, 401, { error: NOT_THEM });
  };
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: fields.password }),
    });
    if (!owner || !res.ok) return await refuse();
    const session = (await res.json()) as { access_token?: string; refresh_token?: string };
    if (!session.access_token || !session.refresh_token) return await refuse();
    return json(req, 200, {
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
  } catch {
    return json(req, 503, { error: 'Signing in is not available right now.' });
  }
});
