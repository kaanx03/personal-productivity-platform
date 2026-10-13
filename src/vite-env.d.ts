/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** The Supabase project's address; with the key, the record is kept there (`src/cloud`). */
  readonly VITE_SUPABASE_URL?: string;
  /** The project's public (anon) key: public by design, every table is closed by RLS. */
  readonly VITE_SUPABASE_ANON_KEY?: string;
}
