import { FunctionsHttpError } from '@supabase/supabase-js';
import type { MessageKey } from '../i18n/en';
import { cloud } from './supabase';
import { flush } from './sync';

/**
 * Signing in: a username and a password, then a code from an authenticator app.
 *
 * The password is checked by the `sign-in` function, which knows the email behind the
 * username and passes them to Supabase Auth; the browser never learns the email. That
 * gives the first factor (aal1), which the database refuses for everything: no table opens
 * below aal2, which only a verified authenticator code gives. The checks here decide what
 * to show; the database is what enforces it.
 */

/** Read before the client takes the tokens out of the address: a reset link was opened. */
const arrivedToReset =
  typeof location !== 'undefined' && /(^|[#&?])type=recovery(&|$)/.test(location.hash);

let resetting = arrivedToReset;

/** Whether this visit came from a reset link and the new password is still to be set. */
export const isResetting = (): boolean => resetting;

export type SignInResult = { ok: true } | { ok: false; message: MessageKey };

export async function signIn(username: string, password: string): Promise<SignInResult> {
  const res = await cloud().functions.invoke<{
    access_token: string;
    refresh_token: string;
  }>('sign-in', { body: { username: username.trim(), password } });
  const data = res.data;
  const error: unknown = res.error;
  if (error || !data) {
    const status = error instanceof FunctionsHttpError ? (error.context as Response).status : 0;
    if (status === 429) return { ok: false, message: 'auth.tooMany' };
    if (status === 400 || status === 401 || status === 403)
      return { ok: false, message: 'auth.wrong' };
    return { ok: false, message: 'auth.unavailable' };
  }
  const { error: e } = await cloud().auth.setSession(data);
  return e ? { ok: false, message: 'auth.unavailable' } : { ok: true };
}

/** Asks for a reset link. The answer is the same whatever was typed. */
export async function requestReset(username: string): Promise<boolean> {
  const res = await cloud().functions.invoke('password-reset', {
    body: { username: username.trim() },
  });
  return res.error === null;
}

/**
 * Where the signed-in visitor stands: no session; a session with the authenticator still
 * to set up, or still to be checked; or through (aal2).
 */
export type Standing = 'signedOut' | 'enroll' | 'verify' | 'through';

export async function standing(): Promise<Standing> {
  const { data } = await cloud().auth.getSession();
  if (!data.session) return 'signedOut';
  const { data: aal, error } = await cloud().auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw error;
  if (aal.currentLevel === 'aal2') return 'through';
  return aal.nextLevel === 'aal2' ? 'verify' : 'enroll';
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

/** The authenticator already set up, to check a code against. */
export async function verifiedFactor(): Promise<string | null> {
  const { data, error } = await cloud().auth.mfa.listFactors();
  if (error) throw error;
  return data.totp[0]?.id ?? null;
}

/** Checks a six-digit code; on success the session is aal2. */
export async function checkCode(factorId: string, code: string): Promise<boolean> {
  const { error } = await cloud().auth.mfa.challengeAndVerify({ factorId, code });
  return !error;
}

/** Sets a new password (after a reset link and the code). Returns the message for a refusal. */
export async function setPassword(password: string): Promise<MessageKey | null> {
  const { error } = await cloud().auth.updateUser({ password });
  if (!error) {
    resetting = false;
    return null;
  }
  return error.code === 'weak_password' ? 'auth.weak' : 'auth.unavailable';
}

/**
 * Signs out, this device or every one (`global` ends every session the account has), after
 * writing what is still unsent. The page starts again, so nothing of the record stays in
 * memory either.
 */
export async function signOut(scope: 'local' | 'global' = 'local'): Promise<void> {
  await flush();
  await cloud()
    .auth.signOut({ scope })
    .catch(() => undefined);
  location.replace(location.pathname);
}

/** Back to the sign-in screen whenever the session ends: expired, revoked, signed out. */
export function watchSession(): void {
  cloud().auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') location.replace(location.pathname);
  });
}

/** The rule the project enforces, checked here first so the answer is immediate. */
export const strongEnough = (p: string): boolean =>
  p.length >= 12 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p);
