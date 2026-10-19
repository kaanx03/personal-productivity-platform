// Deletes the caller's account and everything in it, at the caller's request (Settings →
// Danger zone → Delete account).
//
// Only the account the session belongs to, and only with its password: a session left open
// on a borrowed phone is not enough to remove someone's record. A person who set up an
// authenticator must have given its code in this session (aal2), as every read of the record
// asks. The pictures go first (the bucket is not tied to the account), then the account,
// which takes every row of the record with it (each table's `user_id` references
// `auth.users` with `on delete cascade`).

import {
  ANON_KEY,
  SERVICE_KEY,
  SUPABASE_URL,
  allowedOrigin,
  callerIp,
  corsHeaders,
  json,
  keyHeaders,
  mayTry,
  readFields,
} from '../_shared/guard.ts';

const admin = keyHeaders(SERVICE_KEY);

/** The claims of a token Supabase Auth has just accepted (so they need no check of their own). */
function claims(token: string): Record<string, unknown> {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(atob(part.padEnd(part.length + ((4 - (part.length % 4)) % 4), '=')));
  } catch {
    return {};
  }
}

/** The signed-in user the token belongs to, asked of Supabase Auth: a revoked one is refused. */
async function userOf(token: string): Promise<{ id: string; email: string } | null> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return null;
  const user = (await res.json()) as { id?: string; email?: string };
  return user.id && user.email ? { id: user.id, email: user.email } : null;
}

async function hasAuthenticator(uid: string): Promise<boolean> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${uid}/factors`, {
    headers: admin,
  });
  if (!res.ok) throw new Error(`factors: ${res.status}`);
  const factors = (await res.json()) as { status?: string }[];
  return factors.some((f) => f.status === 'verified');
}

/** Whether the password is the account's. The session it makes is ended at once. */
async function passwordMatches(email: string, password: string): Promise<boolean> {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: ANON_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) return false;
  const session = (await res.json()) as { access_token?: string };
  if (session.access_token) {
    await fetch(`${SUPABASE_URL}/auth/v1/logout?scope=local`, {
      method: 'POST',
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${session.access_token}` },
    }).catch(() => undefined);
  }
  return true;
}

/** Every file in the person's folder of the pictures bucket. */
async function removePictures(uid: string): Promise<void> {
  for (let round = 0; round < 10; round++) {
    const list = await fetch(`${SUPABASE_URL}/storage/v1/object/list/pictures`, {
      method: 'POST',
      headers: { ...admin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: `${uid}/`, limit: 1000, offset: 0 }),
    });
    if (!list.ok) throw new Error(`list pictures: ${list.status}`);
    const files = ((await list.json()) as { name: string; id: string | null }[]).filter(
      (f) => f.id !== null,
    );
    if (!files.length) return;
    const gone = await fetch(`${SUPABASE_URL}/storage/v1/object/pictures`, {
      method: 'DELETE',
      headers: { ...admin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: files.map((f) => `${uid}/${f.name}`) }),
    });
    if (!gone.ok) throw new Error(`remove pictures: ${gone.status}`);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders(req) });
  if (req.method !== 'POST' || !allowedOrigin(req)) return json(req, 403, { error: 'origin' });

  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '');
  const fields = await readFields(req, ['password'] as const);
  if (!token || !fields) return json(req, 400, { error: 'request' });

  try {
    const user = await userOf(token);
    if (!user) return json(req, 401, { error: 'session' });
    if (claims(token).aal !== 'aal2' && (await hasAuthenticator(user.id))) {
      return json(req, 403, { error: 'code' });
    }
    if (!(await mayTry(callerIp(req)))) return json(req, 429, { error: 'attempts' });
    if (!(await passwordMatches(user.email, fields.password))) {
      return json(req, 403, { error: 'password' });
    }

    await removePictures(user.id);
    const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${user.id}`, {
      method: 'DELETE',
      headers: admin,
    });
    if (!res.ok) throw new Error(`delete user: ${res.status}`);
    return json(req, 200, { ok: true });
  } catch (e) {
    console.error('delete-account:', e instanceof Error ? e.message : e);
    return json(req, 503, { error: 'unavailable' });
  }
});
