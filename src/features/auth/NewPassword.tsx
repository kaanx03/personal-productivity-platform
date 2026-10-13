import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { setPassword, strongEnough } from '../../cloud/auth';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { AuthError, AuthHeading } from './AuthShell';
import { PasswordInput } from './SignIn';

/**
 * After a reset link and the authenticator's code: the new password, typed twice. The
 * rule is the project's (twelve characters, both cases, a digit), checked here first so
 * the answer is immediate, and again by Supabase.
 */
export function NewPassword({ onDone }: { onDone: () => void }) {
  const tx = useI18n();
  const [first, setFirst] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!strongEnough(first)) return setError('auth.weak');
    if (first !== again) return setError('auth.mismatch');
    setBusy(true);
    setError(null);
    const refused = await setPassword(first);
    setBusy(false);
    if (refused) setError(refused);
    else onDone();
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <AuthHeading title={tx.t('auth.newPasswordTitle')} body={tx.t('auth.weak')} />
      <div className="mt-8 space-y-5">
        <Field label={tx.t('auth.newPassword')}>
          {(id) => (
            <PasswordInput
              id={id}
              value={first}
              onChange={setFirst}
              autoComplete="new-password"
              invalid={error === 'auth.weak'}
            />
          )}
        </Field>
        <Field label={tx.t('auth.again')}>
          {(id) => (
            <PasswordInput
              id={id}
              value={again}
              onChange={setAgain}
              autoComplete="new-password"
              invalid={error === 'auth.mismatch'}
            />
          )}
        </Field>
      </div>
      <AuthError message={error ? tx.t(error) : null} />
      <Button type="submit" variant="primary" size="lg" block loading={busy} className="mt-2">
        {tx.t('auth.savePassword')}
      </Button>
      <p className="mt-6 text-meta text-ink-3 text-center">{tx.t('auth.newPasswordBody')}</p>
    </form>
  );
}
