// What the functions stand on (`delete-account`): who may call them (CORS), the project's
// keys, and the attempt counter that slows down guessing the password it asks for. The
// old `sign-in` function's owner username and email went with it (October 2026).

const env = (k: string): string => Deno.env.get(k) ?? '';

export const SUPABASE_URL = env('SUPABASE_URL');
/**
 * The project's keys. The real project uses the new keys (`sb_publishable_…`, `sb_secret_…`),
 * set as secrets of their own, its old JWT keys switched off; the local stack has only the
 * old kind, which Supabase provides to every function.
 */
export const ANON_KEY = env('AURA_PUBLISHABLE_KEY') || env('SUPABASE_ANON_KEY');
/** Passes every rule in the database: used only on the server, never sent anywhere. */
export const SERVICE_KEY = env('AURA_SECRET_KEY') || env('SUPABASE_SERVICE_ROLE_KEY');

/**
 * How a key is sent. A new key is not a token: it goes as `apikey` alone and the gateway
 * stands in the role for it. An old one goes as the bearer token too.
 */
export const keyHeaders = (key: string): Record<string, string> =>
  key.startsWith('sb_') ? { apikey: key } : { apikey: key, Authorization: `Bearer ${key}` };

/** The app's own addresses: the desktop app's window, the Android app's, and local development. */
const ALLOWED = env('ALLOWED_ORIGINS')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

/**
 * CORS for the app's own windows only. Any other origin gets no allow-origin header at all:
 * it used to get `null`, which is the origin a sandboxed frame or a local file sends, so a
 * page in one could read the answers. This only stops browsers; the password and the
 * authenticator code are what keep anyone else out.
 */
export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  return {
    ...(ALLOWED.includes(origin) ? { 'Access-Control-Allow-Origin': origin } : {}),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

export function allowedOrigin(req: Request): boolean {
  return ALLOWED.includes(req.headers.get('origin') ?? '');
}

export const json = (req: Request, status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(req),
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });

/** The caller's address, as the platform passes it on. */
export const callerIp = (req: Request): string =>
  (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'unknown';

/**
 * Counts this attempt and says whether it may go ahead: at most ten from one address and
 * sixty in all in fifteen minutes (`note_sign_in_attempt`). If the count cannot be made,
 * the answer is no: a guard that fails open is no guard.
 */
export async function mayTry(ip: string): Promise<boolean> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/note_sign_in_attempt`, {
      method: 'POST',
      headers: { ...keyHeaders(SERVICE_KEY), 'Content-Type': 'application/json' },
      body: JSON.stringify({ from_ip: ip }),
    });
    return res.ok && (await res.json()) === true;
  } catch {
    return false;
  }
}

/** Reads a JSON body of short strings; null if it is anything else. */
export async function readFields<K extends string>(
  req: Request,
  keys: readonly K[],
  max = 256,
): Promise<Record<K, string> | null> {
  try {
    const body = (await req.json()) as Record<string, unknown>;
    const out = {} as Record<K, string>;
    for (const k of keys) {
      const v = body[k];
      if (typeof v !== 'string' || !v || v.length > max) return null;
      out[k] = v;
    }
    return out;
  } catch {
    return null;
  }
}
