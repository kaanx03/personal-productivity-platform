import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { CLOUD } from './config';

/**
 * The one Supabase client, made on first use.
 *
 * The session (the tokens, nothing of the record) is kept where supabase-js keeps it in a
 * browser, under `aura.session`, so a phone does not ask for the password and the code on
 * every visit; signing out removes it.
 *
 * A session is only ever made by signing in here (`auth.ts`): nothing is taken from the
 * page's address (`detectSessionInUrl: false`). It was read from there for the reset links,
 * which the server emailed with their tokens in the address; with the reset gone (October
 * 2026), an address carrying tokens could only be someone else's session.
 */

/** A request that has not answered in this long has failed; the writer tries again. */
const TIMEOUT_MS = 15_000;

function timeout(signal: AbortSignal | null | undefined): AbortSignal {
  const limit = AbortSignal.timeout(TIMEOUT_MS);
  if (!signal) return limit;
  // Not in every webview yet: then the caller's own signal is kept, without the limit.
  return 'any' in AbortSignal ? AbortSignal.any([signal, limit]) : signal;
}

/**
 * Every request to the project: limited in time, and never kept in the browser's HTTP cache
 * (`no-store`). The answers are the record, a picture of one's own, a session: none of it
 * may stay on the device.
 */
const timedFetch: typeof fetch = (input, init) =>
  fetch(input, { ...init, cache: 'no-store', signal: timeout(init?.signal) });

let client: SupabaseClient | null = null;

export function cloud(): SupabaseClient {
  if (!CLOUD) throw new Error('Aura is not connected to Supabase.');
  client ??= createClient(CLOUD.url, CLOUD.key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      storageKey: 'aura.session',
    },
    global: { fetch: timedFetch },
  });
  return client;
}
