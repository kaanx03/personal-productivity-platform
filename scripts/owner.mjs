// Looks after an account from this computer, with the service-role key: the owner's, or
// anyone's with `--email <address>` (for someone who lost the phone their authenticator was on).
// Anyone can make an account in the app (October 2026); this is for what the app cannot do.
//
//   node scripts/owner.mjs set         create the account (or change its password), its email
//                                      taken as confirmed (`--generate` makes a strong password
//                                      and shows it once)
//   node scripts/owner.mjs reset-2fa   remove its authenticator, for a lost phone; it can be set
//                                      up again in Settings
//   node scripts/owner.mjs status      whether the account exists, is confirmed, and has an authenticator
//
// Reads SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and OWNER_EMAIL from the environment, or from
// a file named with --env (`node scripts/owner.mjs set --env supabase/.env.owner`;
// through pnpm the options need a `--` first: `pnpm owner -- set --env …`). The service-role key
// passes every rule in the database: it stays on this computer, never in the app, never in
// git. The password is typed here, hidden; Supabase is given only what the app draws from it
// (the record is end-to-end encrypted with the password itself, which no server sees). This
// script can never open a record: it holds no key to one.

import { createClient } from '@supabase/supabase-js';
import { randomInt } from 'node:crypto';
import { authPassword } from './auth-password.mjs';
import { createInterface } from 'node:readline';

const args = process.argv.slice(2);
const valueOf = (flag) => {
  const at = args.indexOf(flag);
  return at >= 0 ? args[at + 1] : undefined;
};
const envFile = valueOf('--env');
if (envFile) process.loadEnvFile(envFile);
const command =
  args.find((a, i) => !a.startsWith('--') && !['--env', '--email'].includes(args[i - 1])) ??
  'status';

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
const OWNER_EMAIL = valueOf('--email') ?? process.env.OWNER_EMAIL;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !OWNER_EMAIL) {
  console.error(
    'Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and OWNER_EMAIL or --email (or pass --env <file>).',
  );
  process.exit(1);
}

const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/** The same rule as the project's: twelve characters, lower and upper case, a digit. */
function weakness(p) {
  if (p.length < 12) return 'at least 12 characters';
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/\d/.test(p)) {
    return 'lower and upper case letters and a digit';
  }
  return null;
}

/** Asks a question; with `hidden`, nothing typed is shown. */
function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      rl._writeToOutput = (s) => {
        if (s.includes(question)) rl.output.write(question);
      };
    }
    rl.question(question, (answer) => {
      rl.close();
      if (hidden) process.stdout.write('\n');
      resolve(answer);
    });
  });
}

/**
 * A password made here (`--generate`): twenty characters from letters, digits and `-_.`,
 * drawn with the system's secure random source, with every kind the rule asks for. Shown
 * once, in this terminal only.
 */
function generated() {
  const all = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789-_.';
  for (;;) {
    let p = '';
    for (let i = 0; i < 20; i++) p += all[randomInt(all.length)];
    if (!weakness(p)) return p;
  }
}

async function password() {
  if (args.includes('--generate')) {
    const made = generated();
    console.log(
      `\nYour password, shown this once. Keep it in a password manager:\n\n    ${made}\n`,
    );
    return made;
  }
  // For a scripted local setup (the tests); typing it is the usual way.
  const given = process.env.OWNER_PASSWORD;
  if (given) {
    const weak = weakness(given);
    if (weak) throw new Error(`OWNER_PASSWORD needs ${weak}.`);
    return given;
  }
  for (;;) {
    const first = await ask('New password: ', true);
    const weak = weakness(first);
    if (weak) {
      console.log(`It needs ${weak}.`);
      continue;
    }
    if ((await ask('Again: ', true)) === first) return first;
    console.log('Those did not match.');
  }
}

async function findOwner() {
  const email = OWNER_EMAIL.trim().toLowerCase();
  for (let page = 1; ; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const found = data.users.find((u) => u.email?.toLowerCase() === email);
    if (found || data.users.length < 200) return found ?? null;
  }
}

async function endSessions(uid) {
  const { error } = await admin.rpc('end_sessions', { uid });
  if (error) throw error;
}

async function set() {
  const existing = await findOwner();
  const pass = authPassword(OWNER_EMAIL, await password());
  if (existing) {
    const { error } = await admin.auth.admin.updateUserById(existing.id, { password: pass });
    if (error) throw error;
    // A password is changed here when the old one may be known: every device signs in again.
    await endSessions(existing.id);
    console.log(
      'Password changed. Every device signs in again. The record is still locked with the old\n' +
        'password: the next sign-in asks for the recovery key, and without it starts empty.',
    );
  } else {
    const { error } = await admin.auth.admin.createUser({
      email: OWNER_EMAIL.trim(),
      password: pass,
      email_confirm: true,
    });
    if (error) throw error;
    console.log(
      'Account created. Sign in to the app with its email and this password; the first\n' +
        'sign-in makes the record and shows its recovery key.',
    );
  }
}

async function resetTwoFactor() {
  const owner = await findOwner();
  if (!owner) throw new Error('There is no account with that email.');
  const { data, error } = await admin.auth.admin.mfa.listFactors({ userId: owner.id });
  if (error) throw error;
  for (const f of data.factors) {
    const { error: e } = await admin.auth.admin.mfa.deleteFactor({ id: f.id, userId: owner.id });
    if (e) throw e;
  }
  // Signed out everywhere: a session made with the old authenticator should not outlive it.
  await endSessions(owner.id);
  console.log(
    data.factors.length
      ? 'Authenticator removed. Sign in with the password; a new one can be set up in Settings.'
      : 'There was no authenticator.',
  );
}

async function status() {
  const owner = await findOwner();
  if (!owner) {
    console.log('No account with that email. Run: node scripts/owner.mjs set --env <file>');
    return;
  }
  const { data: mfa, error } = await admin.auth.admin.mfa.listFactors({ userId: owner.id });
  if (error) throw error;
  const verified = mfa.factors.filter((f) => f.status === 'verified').length;
  console.log(
    `Account: yes. Email confirmed: ${owner.email_confirmed_at ? 'yes' : 'no'}. Authenticator: ${verified ? 'set up' : 'none'}.`,
  );
}

try {
  if (command === 'set') await set();
  else if (command === 'reset-2fa') await resetTwoFactor();
  else if (command === 'status') await status();
  else {
    console.error(`Unknown command "${command}". Use set, reset-2fa or status.`);
    process.exit(1);
  }
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
