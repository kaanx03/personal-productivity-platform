import { useId, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { PASSWORD_MAX, emailOk, passwordOk, signUp } from '../../cloud/auth';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { AuthError, AuthHeading, AuthSwitch } from './AuthShell';
import { EmailField, PasswordInput, PasswordRules } from './SignIn';

/**
 * What end-to-end means for the person, said before the account is made (the owner's
 * request, October 2026): no one else can open the record, and so a forgotten password with
 * no recovery key cannot be undone by anyone.
 */
function E2ENotice() {
  const tx = useI18n();
  return (
    <div className="mt-6 flex gap-3 rounded-md bg-surface-sunken p-4">
      <Icon name="lock" className="mt-0.5 text-[20px] text-ink" />
      <div className="min-w-0">
        <p className="font-sans text-title-sm text-ink">{tx.t('auth.e2eTitle')}</p>
        <p className="mt-1 text-body-sm text-ink-2">{tx.t('auth.e2eBody')}</p>
        <p className="mt-2 text-body-sm text-ink-2">{tx.t('auth.e2eWarning')}</p>
      </div>
    </div>
  );
}

/**
 * A new account: an email and a password that meets the rules, ticked off as it is typed.
 * Its email then carries the code that confirms it (`EmailCode`); nothing opens before that.
 */
export function SignUp({
  initialEmail = '',
  onSent,
  onSignIn,
}: {
  initialEmail?: string;
  onSent: (email: string) => void;
  onSignIn: (email: string) => void;
}) {
  const tx = useI18n();
  const rulesId = useId();
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!email.trim() || !password) return setError('auth.required');
    if (!emailOk(email)) return setError('auth.badEmail');
    if (password.length > PASSWORD_MAX) return setError('auth.longPassword');
    if (!passwordOk(password)) return setError('auth.weakPassword');
    setBusy(true);
    setError(null);
    const result = await signUp(email, password);
    setBusy(false);
    if (result.ok) {
      setPassword('');
      onSent(email.trim());
    } else {
      setError(result.message);
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <AuthHeading title={tx.t('auth.signUpTitle')} body={tx.t('auth.signUpBody')} />
      <div className="mt-8 space-y-5">
        <EmailField value={email} onChange={setEmail} autoFocus />
        <Field label={tx.t('auth.password')}>
          {(id) => (
            <>
              <PasswordInput
                id={id}
                value={password}
                onChange={setPassword}
                autoComplete="new-password"
                describedBy={rulesId}
              />
              <PasswordRules id={rulesId} password={password} />
            </>
          )}
        </Field>
      </div>
      <E2ENotice />
      <AuthError message={error ? tx.t(error) : null} />
      <Button type="submit" variant="primary" size="lg" block loading={busy} className="mt-2">
        {tx.t('auth.createAccount')}
      </Button>
      <AuthSwitch
        question={tx.t('auth.haveAccount')}
        action={tx.t('auth.signIn')}
        onClick={() => onSignIn(email.trim())}
      />
    </form>
  );
}
