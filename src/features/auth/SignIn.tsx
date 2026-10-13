import { useState, type FormEvent } from 'react';
import { Button, IconButton } from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/Field';
import { requestReset, signIn } from '../../cloud/auth';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { AUTH_FIELD, AuthError, AuthHeading } from './AuthShell';

/** A password field with a button that shows what was typed: a phone's keyboard mistypes. */
export function PasswordInput({
  id,
  value,
  onChange,
  autoComplete,
  invalid,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  autoComplete: 'current-password' | 'new-password';
  invalid?: boolean;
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
        invalid={invalid}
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

/** The username and the password; the server says only whether they matched. */
export function SignIn({ onDone, onForgot }: { onDone: () => void; onForgot: () => void }) {
  const tx = useI18n();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!username.trim() || !password) {
      setError('auth.required');
      return;
    }
    setBusy(true);
    setError(null);
    const result = await signIn(username, password);
    setBusy(false);
    if (result.ok) {
      setPassword('');
      onDone();
    } else {
      setError(result.message);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <AuthHeading title={tx.t('auth.signInTitle')} body={tx.t('auth.signInBody')} />
      <div className="mt-8 space-y-5">
        <Field label={tx.t('auth.username')}>
          {(id) => (
            <TextInput
              id={id}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={64}
              className={AUTH_FIELD}
            />
          )}
        </Field>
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
      <AuthError message={error ? tx.t(error) : null} />
      <Button type="submit" variant="primary" size="lg" block loading={busy} className="mt-2">
        {tx.t('auth.signIn')}
      </Button>
      <div className="mt-3 flex justify-center">
        <Button variant="ghost" onClick={onForgot}>
          {tx.t('auth.forgot')}
        </Button>
      </div>
    </form>
  );
}

/**
 * Asks for a reset link by username. The answer is the same whether or not the username is
 * the owner's, so the screen cannot be used to find out.
 */
export function Forgot({ onBack }: { onBack: () => void }) {
  const tx = useI18n();
  const [username, setUsername] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !username.trim()) return;
    setBusy(true);
    setError(null);
    const ok = await requestReset(username);
    setBusy(false);
    if (ok) setSent(true);
    else setError('auth.unavailable');
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <AuthHeading title={tx.t('auth.forgotTitle')} body={tx.t('auth.forgotBody')} />
      {sent ? (
        <p role="status" className="mt-8 text-body text-ink">
          {tx.t('auth.linkSent')}
        </p>
      ) : (
        <>
          <div className="mt-8">
            <Field label={tx.t('auth.username')}>
              {(id) => (
                <TextInput
                  id={id}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  maxLength={64}
                  className={AUTH_FIELD}
                />
              )}
            </Field>
          </div>
          <AuthError message={error ? tx.t(error) : null} />
          <Button type="submit" variant="primary" size="lg" block loading={busy} className="mt-2">
            {tx.t('auth.sendLink')}
          </Button>
        </>
      )}
      <div className="mt-3 flex justify-center">
        <Button variant="ghost" icon="arrow_back" onClick={onBack}>
          {tx.t('auth.backToSignIn')}
        </Button>
      </div>
    </form>
  );
}
