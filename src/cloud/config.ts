/**
 * Whether the record is kept in Supabase, and where.
 *
 * Both values are built into the app (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, from
 * `.env.local` or Vercel's settings). The key is the project's public one: anyone can read
 * it from the page, and it opens nothing by itself, since every table admits only the
 * owner signed in with the second factor (`supabase/migrations`). The service-role key is
 * never here.
 *
 * Without them the desktop app keeps its record in the SQLite file as before, and a
 * browser in development keeps it in `localStorage`.
 */

/**
 * A value as typed into a settings page or piped from a shell: spaces, line ends and a
 * byte-order mark at either end removed (a BOM once came in from a Windows pipe and made
 * the address unusable). Written out, not `trim()`: the bundler folds `trim()` on a constant
 * and its folding kept the mark.
 */
const clean = (v: string | undefined): string =>
  (v ?? '').replace(/^[\s\uFEFF]+|[\s\uFEFF]+$/g, '');

const url = clean(import.meta.env.VITE_SUPABASE_URL);
const key = clean(import.meta.env.VITE_SUPABASE_ANON_KEY);

export const CLOUD: { url: string; key: string } | null = url && key ? { url, key } : null;

export const isCloud = (): boolean => CLOUD !== null;
