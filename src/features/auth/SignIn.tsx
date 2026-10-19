import { useState, type FormEvent } from 'react';
import { Button, IconButton } from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { PASSWORD_MAX, PASSWORD_RULES, emailOk, signIn } from '../../cloud/auth';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { AUTH_FIELD, AuthError, AuthHeading, AuthSwitch } from './AuthShell';

/** A password field with a button that shows what was typed: a phone's keyboard mistypes. */
export function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
  invalid,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: 'current-password' | 'new-password';
  invalid?: boolean;
  describedBy?: string;
}) {
  const tx = useI18n();
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <TextInput
        id={id}
        type={shown ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={PASSWORD_MAX}
        invalid={invalid}
        aria-describedby={describedBy}
        className={`${AUTH_FIELD} pr-12`}
      />
      <IconButton
        icon={shown ? 'visibility_off' : 'visibility'}
        label={tx.t(shown ? 'auth.hidePassword' : 'auth.showPassword')}
        size="md"
        className="absolute right-1 top-1"
        onClick={() => setShown(!shown)}
      />
    </div>
  );
}

/**
 * What a new password needs, ticked off as it is typed: the same rule the server holds
 * (`config.toml`), so a password that passes here is never refused there. Ink, not the
 * ramp: a rule met is not progress toward a goal.
 */
export function PasswordRules({ id, password }: { id: string; password: string }) {
  const tx = useI18n();
  return (
    <div id={id} className="mt-3">
      <p className="sr-only">{tx.t('auth.rules')}</p>
      <ul className="space-y-1">
        {PASSWORD_RULES.map((r) => {
          const met = r.ok(password);
          return (
            <li
              key={r.key}
              className={`flex items-center gap-2 text-body-sm ${met ? 'text-ink' : 'text-ink-3'}`}
            >
              <Icon name={met ? 'check' : 'remove'} className="text-[18px]" />
              <span>
                {tx.t(r.key)}
                <span className="sr-only">: {tx.t(met ? 'auth.ruleMet' : 'auth.ruleNotMet')}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The email field these screens share. */
export function EmailField({
  value,
  onChange,
  autoFocus,
}: {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
}) {
  const tx = useI18n();
  return (
    <Field label={tx.t('auth.email')}>
      {(id) => (
        <TextInput
          id={id}
          type="email"
          inputMode="email"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={254}
          autoFocus={autoFocus}
          className={AUTH_FIELD}
        />
      )}
    </Field>
  );
}

/**
 * The email and the password; the server says only whether they matched. An account whose
 * email was never confirmed goes to the code instead.
 */
export function SignIn({
  initialEmail = '',
  onDone,
  onUnconfirmed,
  onForgot,
  onSignUp,
}: {
  initialEmail?: string;
  onDone: () => void;
  onUnconfirmed: (email: string) => void;
  onForgot: (email: string) => void;
  onSignUp: (email: string) => void;
}) {
  const tx = useI18n();
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) {
      setError('auth.required');
      return;
    }
    if (!emailOk(email)) {
      setError('auth.badEmail');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await signIn(email, password);
    setBusy(false);
    if (result.ok) {
      setPassword('');
      onDone();
    } else if ('unconfirmed' in result) {
      onUnconfirmed(email.trim());
    } else {
      setError(result.message);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <AuthHeading title={tx.t('auth.signInTitle')} body={tx.t('auth.signInBody')} />
      <div className="mt-8 space-y-5">
        <EmailField value={email} onChange={setEmail} />
        <Field label={tx.t('auth.password')}>
          {(id) => (
            <PasswordInput
              id={id}
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
            />
          )}
        </Field>
      </div>
      <div className="mt-2 flex justify-end">
        <Button variant="ghost" size="sm" onClick={() => onForgot(email.trim())}>
          {tx.t('auth.forgot')}
        </Button>
      </div>
      <AuthError message={error ? tx.t(error) : null} />
      <Button type="submit" variant="primary" size="lg" block loading={busy} className="mt-2">
        {tx.t('auth.signIn')}
      </Button>
      <AuthSwitch
        question={tx.t('auth.noAccount')}
        action={tx.t('auth.createAccount')}
        onClick={() => onSignUp(email.trim())}
      />
    </form>
  );
}
