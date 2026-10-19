import {
  FunctionsHttpError,
  isAuthRetryableFetchError,
  type AuthError,
} from '@supabase/supabase-js';
import type { MessageKey } from '../i18n/en';
import { fromPassword, type PasswordKeys } from './crypto';
import { cloud } from './supabase';
import { flush } from './sync';
import { lock } from './vault';

/**
 * Accounts (October 2026: anyone may have one). An email and a password; a new account is
 * confirmed with the eight-digit code its email carries, and a forgotten password is
 * replaced the same way. Typed into the app, never a link: there is no web page to open.
 *
 * The password never leaves the device (end-to-end, `crypto.ts`): Supabase Auth is given a
 * password drawn from it (`authPassword`), and the key drawn beside it opens the record's
 * vault. The keys of the last password typed are held here, in memory, until the record is
 * opened with them (`takePasswordKeys`).
 *
 * A code from an authenticator app is each person's choice (Settings). Once one is set up,
 * every sign-in asks for it, and the database lets nothing through until it is given
 * (`public.mfa_ok()` in every rule). The checks here decide what to show; the database is
 * what enforces it.
 */

let pending: PasswordKeys | null = null;

/** The keys of the password just typed, once: the record is opened with them, then they go. */
export function takePasswordKeys(): PasswordKeys | null {
  const keys = pending;
  pending = null;
  return keys;
}

export type AuthResult = { ok: true } | { ok: false; message: MessageKey };

/** The same rule as the project's (`config.toml`): twelve or more, both cases, a digit. */
export const PASSWORD_RULES = [
  { key: 'auth.ruleLength', ok: (p: string) => p.length >= 12 },
  { key: 'auth.ruleCase', ok: (p: string) => /[a-z]/.test(p) && /[A-Z]/.test(p) },
  { key: 'auth.ruleDigit', ok: (p: string) => /\d/.test(p) },
] as const satisfies readonly { key: MessageKey; ok: (p: string) => boolean }[];

/** Supabase Auth refuses a longer one (bcrypt reads 72 bytes). */
export const PASSWORD_MAX = 72;

export const passwordOk = (p: string): boolean =>
  p.length <= PASSWORD_MAX && PASSWORD_RULES.every((r) => r.ok(p));

/** An address worth sending a code to; the server has the last word. */
export const emailOk = (e: string): boolean =>
  e.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

/** The eight digits an email carries (`otp_length`). */
export const EMAIL_CODE_LENGTH = 8;

/**
 * What to say for an error from Supabase Auth. Signing in and asking for a new password never
 * say whether an address has an account; making one does, since Supabase Auth itself answers
 * `user_already_exists` there (checked against v2.197): hiding it here would only leave the
 * person waiting for a code that never comes.
 */
export function authMessage(
  error: AuthError,
  fallback: MessageKey = 'auth.unavailable',
): MessageKey {
  if (isAuthRetryableFetchError(error)) return 'auth.unavailable';
  switch (error.code) {
    case 'invalid_credentials':
      return 'auth.wrong';
    case 'weak_password':
      return 'auth.weakPassword';
    case 'same_password':
      return 'auth.samePassword';
    case 'email_address_invalid':
    case 'validation_failed':
      return 'auth.badEmail';
    case 'otp_expired':
      return 'auth.badEmailCode';
    case 'over_email_send_rate_limit':
      return 'auth.tooManyEmails';
    case 'over_request_rate_limit':
      return 'auth.tooMany';
    case 'signup_disabled':
      return 'auth.signUpClosed';
    case 'user_already_exists':
      return 'auth.exists';
    case 'email_address_not_authorized':
      return 'auth.cannotEmail';
  }
  return error.status === 429 ? 'auth.tooMany' : fallback;
}

const tidyEmail = (e: string) => e.trim().toLowerCase();

export type SignInResult = AuthResult | { ok: false; unconfirmed: true };

export async function signIn(email: string, password: string): Promise<SignInResult> {
  const keys = await fromPassword(email, password);
  const { error } = await cloud().auth.signInWithPassword({
    email: tidyEmail(email),
    password: keys.authPassword,
  });
  if (!error || error.code === 'email_not_confirmed') pending = keys;
  if (!error) return { ok: true };
  if (error.code === 'email_not_confirmed') return { ok: false, unconfirmed: true };
  return { ok: false, message: authMessage(error, 'auth.wrong') };
}

/**
 * Makes an account; its email then carries the code that confirms it. The password's keys
 * are kept for the vault, which is made once the code is given.
 */
export async function signUp(email: string, password: string): Promise<AuthResult> {
  const keys = await fromPassword(email, password);
  const { error } = await cloud().auth.signUp({
    email: tidyEmail(email),
    password: keys.authPassword,
  });
  if (error) return { ok: false, message: authMessage(error) };
  pending = keys;
  return { ok: true };
}

/** Whether `password` is the signed-in account's: its keys, drawn again (Settings asks it). */
export async function keysFor(password: string): Promise<PasswordKeys | null> {
  const email = await currentEmail();
  return email ? fromPassword(email, password) : null;
}

/** The code from the email that confirms a new account; on success the person is signed in. */
export async function confirmEmail(email: string, code: string): Promise<AuthResult> {
  const { error } = await cloud().auth.verifyOtp({
    email: tidyEmail(email),
    token: code,
    type: 'email',
  });
  return error ? { ok: false, message: authMessage(error, 'auth.badEmailCode') } : { ok: true };
}

export async function resendConfirmation(email: string): Promise<AuthResult> {
  const { error } = await cloud().auth.resend({ type: 'signup', email: tidyEmail(email) });
  return error ? { ok: false, message: authMessage(error) } : { ok: true };
}

/** Sends the code for a new password. Answered the same whether the address has an account. */
export async function askNewPassword(email: string): Promise<AuthResult> {
  const { error } = await cloud().auth.resetPasswordForEmail(tidyEmail(email));
  return error ? { ok: false, message: authMessage(error) } : { ok: true };
}

/** The code from that email: the person is signed in, to set the new password next. */
export async function confirmRecovery(email: string, code: string): Promise<AuthResult> {
  const { error } = await cloud().auth.verifyOtp({
    email: tidyEmail(email),
    token: code,
    type: 'recovery',
  });
  return error ? { ok: false, message: authMessage(error, 'auth.badEmailCode') } : { ok: true };
}

export type PasswordChange =
  | { ok: true; keys: PasswordKeys }
  | { ok: false; message: MessageKey }
  /** Supabase Auth wants a code by email first (`secure_password_change`): it was sent. */
  | { ok: false; needsCode: true };

/**
 * Gives the account a new password (its drawn form). The vault is wrapped for it after, by
 * the caller, with the keys this returns. A session older than a day must confirm the change
 * with a code by email (`nonce`).
 */
export async function setPassword(password: string, nonce?: string): Promise<PasswordChange> {
  const email = await currentEmail();
  if (!email) return { ok: false, message: 'auth.sessionEnded' };
  const keys = await fromPassword(email, password);
  const { error } = await cloud().auth.updateUser({ password: keys.authPassword, nonce });
  if (!error) return { ok: true, keys };
  if (error.code === 'reauthentication_needed' && !nonce) {
    const sent = await cloud().auth.reauthenticate();
    return sent.error
      ? { ok: false, message: authMessage(sent.error) }
      : { ok: false, needsCode: true };
  }
  if (error.code === 'reauthentication_not_valid')
    return { ok: false, message: 'auth.badEmailCode' };
  return { ok: false, message: authMessage(error) };
}

/** The signed-in person's email, as the session holds it. */
export async function currentEmail(): Promise<string | null> {
  const { data } = await cloud().auth.getSession();
  return data.session?.user.email ?? null;
}

export async function currentUserId(): Promise<string> {
  const { data } = await cloud().auth.getSession();
  const uid = data.session?.user.id;
  if (!uid) throw new Error('Not signed in.');
  return uid;
}

/**
 * Where the visitor stands: no session; signed in with the password while an authenticator
 * they set up is still to be asked; or through.
 */
export type Standing = 'signedOut' | 'verify' | 'through';

export async function standing(): Promise<Standing> {
  const { data } = await cloud().auth.getSession();
  if (!data.session) return 'signedOut';
  const { data: aal, error } = await cloud().auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw error;
  return aal.currentLevel === 'aal1' && aal.nextLevel === 'aal2' ? 'verify' : 'through';
}

export interface Enrolment {
  factorId: string;
  /** An SVG image of the QR code, as a data URL. */
  qr: string;
  /** The same secret as text, to type into an app that cannot scan. */
  secret: string;
}

/** Starts setting up the authenticator. A setup left half-way before is cleared first. */
export async function startEnrolment(): Promise<Enrolment> {
  const mfa = cloud().auth.mfa;
  const { data: list, error: e1 } = await mfa.listFactors();
  if (e1) throw e1;
  for (const f of list.all) {
    if (f.status === 'unverified') await mfa.unenroll({ factorId: f.id });
  }
  const { data, error } = await mfa.enroll({
    factorType: 'totp',
    friendlyName: 'Aura',
    issuer: 'Aura',
  });
  if (error) throw error;
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

/** A setup begun and then left (Cancel): nothing half-made stays behind. */
export async function cancelEnrolment(factorId: string): Promise<void> {
  await cloud()
    .auth.mfa.unenroll({ factorId })
    .catch(() => undefined);
}

/** The authenticator already set up, to check a code against. */
export async function verifiedFactor(): Promise<string | null> {
  const { data, error } = await cloud().auth.mfa.listFactors();
  if (error) throw error;
  return data.totp[0]?.id ?? null;
}

/**
 * Checks a six-digit code; on success the session is aal2. Realtime is handed the new token
 * at once: supabase-js does not do it when a code is verified, and once an authenticator is
 * set up the old token is told nothing.
 */
export async function checkCode(factorId: string, code: string): Promise<boolean> {
  const { error } = await cloud().auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return false;
  const { data } = await cloud().auth.getSession();
  if (data.session) await cloud().realtime.setAuth(data.session.access_token);
  return true;
}

/**
 * Turns the authenticator off: its code first, so a session left open somewhere cannot do
 * it alone. Sign-ins then ask for the password only.
 */
export async function removeAuthenticator(code: string): Promise<boolean> {
  const factorId = await verifiedFactor();
  if (!factorId || !(await checkCode(factorId, code))) return false;
  const { error } = await cloud().auth.mfa.unenroll({ factorId });
  return !error;
}

/**
 * Deletes the account and everything in it (the `delete-account` function), with its
 * password. Then the page starts again, signed out.
 */
export async function deleteAccount(password: string): Promise<AuthResult> {
  const keys = await keysFor(password);
  if (!keys) return { ok: false, message: 'auth.sessionEnded' };
  const res = await cloud().functions.invoke<{ ok: boolean }>('delete-account', {
    body: { password: keys.authPassword },
  });
  const error: unknown = res.error;
  if (error || !res.data?.ok) {
    const status = error instanceof FunctionsHttpError ? (error.context as Response).status : 0;
    if (status === 403) return { ok: false, message: 'auth.wrongPassword' };
    if (status === 429) return { ok: false, message: 'auth.tooMany' };
    if (status === 401) return { ok: false, message: 'auth.sessionEnded' };
    return { ok: false, message: 'auth.unavailable' };
  }
  await lock();
  await cloud()
    .auth.signOut({ scope: 'local' })
    .catch(() => undefined);
  location.replace(location.pathname);
  return { ok: true };
}

/**
 * Signs out, this device or every one (`global` ends every session the account has), after
 * writing what is still unsent. This device forgets the record's key, and the page starts
 * again, so nothing of the record stays in memory either.
 */
export async function signOut(scope: 'local' | 'global' = 'local'): Promise<void> {
  await flush();
  await lock();
  await cloud()
    .auth.signOut({ scope })
    .catch(() => undefined);
  location.replace(location.pathname);
}

/**
 * Back to the sign-in screen whenever the session ends: expired, revoked, signed out (here or
 * from another device, "everywhere"). The record's key goes with it.
 */
export function watchSession(): void {
  cloud().auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') void lock().finally(() => location.replace(location.pathname));
  });
}
