// Starts a password reset from a username.
//
// If the username is the owner's, Supabase emails a reset link to the owner's address (a
// secret here). Whatever was typed, the answer is the same, so it says nothing about which
// usernames exist. The link opens the app, which asks for the authenticator code before it
// lets a new password be set.

import {
  ANON_KEY,
  APP_URL,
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

const SENT = { ok: true };

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(req) });
  if (req.method !== 'POST' || !allowedOrigin(req)) return json(req, 403, SENT);

  const fields = await readFields(req, ['username'] as const, 64);
  if (!fields || !(await mayTry(callerIp(req)))) return json(req, 200, SENT);

  if ((await isOwnerName(fields.username)) && OWNER_EMAIL) {
    const to = APP_URL ? `?redirect_to=${encodeURIComponent(APP_URL)}` : '';
    await fetch(`${SUPABASE_URL}/auth/v1/recover${to}`, {
      method: 'POST',
      headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: OWNER_EMAIL }),
    }).catch(() => undefined);
  }
  return json(req, 200, SENT);
});
