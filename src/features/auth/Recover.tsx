import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { PASSWORD_MAX, askNewPassword, emailOk, passwordOk } from '../../cloud/auth';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { AuthError, AuthHeading } from './AuthShell';
import { EmailField, PasswordInput, PasswordRules } from './SignIn';

/**
 * A forgotten password, step one: the email to send the code to. The answer is the same
 * whether the address has an account, so the screen never tells whose it is.
 */
export function Forgot({
  initialEmail = '',
  onSent,
  onBack,
}: {
  initialEmail?: string;
  onSent: (email: string) => void;
  onBack: () => void;
}) {
  const tx = useI18n();
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!emailOk(email)) return setError('auth.badEmail');
    setBusy(true);
    setError(null);
    const result = await askNewPassword(email);
    setBusy(false);
    if (result.ok) onSent(email.trim());
    else setError(result.message);
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <AuthHeading title={tx.t('auth.forgot')} body={tx.t('auth.forgotBody')} />
      <div className="mt-8">
        <EmailField value={email} onChange={setEmail} autoFocus />
      </div>
      <AuthError message={error ? tx.t(error) : null} />
      <Button type="submit" variant="primary" size="lg" block loading={busy} className="mt-2">
        {tx.t('auth.sendCode')}
      </Button>
      <div className="mt-3 flex justify-center">
        <Button variant="ghost" icon="arrow_back" onClick={onBack}>
          {tx.t('auth.backToSignIn')}
        </Button>
      </div>
    </form>
  );
}

/**
 * The last step (after the emailed code, the authenticator's if one is set up, and the
 * recovery key): the new password, held to the same rules as a new account's. `onSave` gives
 * it to the account and locks the record with it, and says what went wrong, if anything.
 */
export function NewPassword({
  onSave,
}: {
  onSave: (password: string) => Promise<MessageKey | null>;
}) {
  const tx = useI18n();
  const rulesId = useId();
  const [password, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (password.length > PASSWORD_MAX) return setError('auth.longPassword');
    if (!passwordOk(password)) return setError('auth.weakPassword');
    setBusy(true);
    setError(null);
    const problem = await onSave(password).catch(() => 'auth.unavailable' as const);
    setBusy(false);
    if (problem) setError(problem);
    else setValue('');
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <AuthHeading title={tx.t('auth.newPasswordTitle')} body={tx.t('auth.newPasswordBody')} />
      <div className="mt-8">
        <Field label={tx.t('auth.password')}>
          {(id) => (
            <>
              <PasswordInput
                id={id}
                value={password}
                onChange={setValue}
                autoComplete="new-password"
                describedBy={rulesId}
              />
              <PasswordRules id={rulesId} password={password} />
            </>
          )}
        </Field>
      </div>
      <AuthError message={error ? tx.t(error) : null} />
      <Button type="submit" variant="primary" size="lg" block loading={busy} className="mt-2">
        {tx.t('auth.savePassword')}
      </Button>
    </form>
  );
}
