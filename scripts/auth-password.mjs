// The password Supabase Auth is given for a typed one, worked out with Node's crypto: the
// same rule as the app's (`src/cloud/crypto.ts`, `fromPassword`), so an account made or reset
// from this computer signs in from the app. `src/cloud/crypto.test.ts` holds the two the same.
// The typed password itself never reaches Supabase.

import { createHash, hkdfSync, pbkdf2Sync } from 'node:crypto';

export function authPassword(email, typed, rounds = 600_000) {
  const salt = createHash('sha256').update(`aura/v1/${email.trim().toLowerCase()}`).digest();
  const master = pbkdf2Sync(typed.normalize('NFC'), salt, rounds, 32, 'sha256');
  const auth = Buffer.from(hkdfSync('sha256', master, Buffer.alloc(0), 'aura/v1/auth', 32));
  return `Aa1.${auth.toString('base64url')}`;
}
