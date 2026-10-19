import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { PASSWORD_MAX, authMessage, emailOk, passwordOk } from './auth';

describe('passwordOk', () => {
  it('holds the project rule: 12 or more, both cases, a digit', () => {
    expect(passwordOk('Abcdefghijk1')).toBe(true);
    expect(passwordOk('Abcdefghij1')).toBe(false); // 11
    expect(passwordOk('abcdefghijk1')).toBe(false); // no upper case
    expect(passwordOk('ABCDEFGHIJK1')).toBe(false); // no lower case
    expect(passwordOk('Abcdefghijkl')).toBe(false); // no digit
  });

  it('refuses what Supabase Auth would refuse as too long', () => {
    expect(passwordOk(`Aa1${'x'.repeat(PASSWORD_MAX - 3)}`)).toBe(true);
    expect(passwordOk(`Aa1${'x'.repeat(PASSWORD_MAX - 2)}`)).toBe(false);
  });
});

describe('emailOk', () => {
  it('takes an address, with spaces at the ends', () => {
    expect(emailOk('ana@example.com')).toBe(true);
    expect(emailOk('  ana@example.com ')).toBe(true);
  });

  it('refuses what cannot be one', () => {
    expect(emailOk('ana')).toBe(false);
    expect(emailOk('ana@example')).toBe(false);
    expect(emailOk('a na@example.com')).toBe(false);
    expect(emailOk(`${'a'.repeat(250)}@example.com`)).toBe(false);
  });
});

describe('authMessage', () => {
  const api = (code: string, status = 400) => new AuthApiError('x', status, code);

  it('says the same for a wrong password and an unknown address', () => {
    expect(authMessage(api('invalid_credentials'))).toBe('auth.wrong');
  });

  it('names what the person can act on', () => {
    expect(authMessage(api('weak_password', 422))).toBe('auth.weakPassword');
    expect(authMessage(api('same_password', 422))).toBe('auth.samePassword');
    expect(authMessage(api('otp_expired', 403))).toBe('auth.badEmailCode');
    expect(authMessage(api('over_email_send_rate_limit', 429))).toBe('auth.tooManyEmails');
    expect(authMessage(api('signup_disabled', 422))).toBe('auth.signUpClosed');
    expect(authMessage(api('user_already_exists', 422))).toBe('auth.exists');
  });

  it('takes any 429 as too many attempts', () => {
    expect(authMessage(api('something_new', 429))).toBe('auth.tooMany');
  });

  it('says the server cannot be reached when the request never arrived', () => {
    expect(authMessage(new AuthRetryableFetchError('offline', 0))).toBe('auth.unavailable');
  });

  it('falls back to what the caller chose', () => {
    expect(authMessage(api('unexpected_failure', 500), 'auth.wrong')).toBe('auth.wrong');
  });
});
