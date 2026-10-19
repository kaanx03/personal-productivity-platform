import { useEffect, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { EMAIL_CODE_LENGTH, type AuthResult } from '../../cloud/auth';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { AuthError, AuthHeading } from './AuthShell';
import { CodeField } from './TwoFactor';

/** The real project sends one email a minute at most (`max_frequency`). */
const RESEND_AFTER_S = 60;

/**
 * The eight-digit code an email carries: to confirm a new account, or to set a new password.
 * A new code can be asked for once a minute; the button counts down until then.
 */
export function EmailCode({
  body,
  justSent,
  onCheck,
  onResend,
  onBack,
}: {
  body: string;
  /** A code was sent a moment ago, so the next waits its minute. */
  justSent: boolean;
  onCheck: (code: string) => Promise<AuthResult>;
  onResend: () => Promise<AuthResult>;
  onBack: () => void;
}) {
  const tx = useI18n();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [note, setNote] = useState<MessageKey | null>(null);
  const [wait, setWait] = useState(justSent ? RESEND_AFTER_S : 0);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  async function check(c = code) {
    if (busy) return;
    if (c.length !== EMAIL_CODE_LENGTH) return setError('auth.emailCodeLength');
    setBusy(true);
    setError(null);
    setNote(null);
    const result = await onCheck(c);
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      setCode('');
    }
  }

  async function resend() {
    setError(null);
    setNote(null);
    const result = await onResend();
    if (result.ok) {
      setNote('auth.resent');
      setWait(RESEND_AFTER_S);
    } else {
      setError(result.message);
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void check();
  };

  return (
    <form onSubmit={submit} noValidate>
      <AuthHeading title={tx.t('auth.confirmTitle')} body={body} />
      <div className="mt-8">
        <CodeField
          code={code}
          length={EMAIL_CODE_LENGTH}
          label={tx.t('auth.emailCode')}
          onChange={(c) => {
            setCode(c);
            setError(null);
          }}
          onComplete={(c) => void check(c)}
          invalid={error !== null}
        />
      </div>
      <AuthError message={error ? tx.t(error) : null} />
      <p role="status" className="sr-only">
        {note ? tx.t(note) : ''}
      </p>
      <Button type="submit" variant="primary" size="lg" block loading={busy} className="mt-2">
        {tx.t('auth.confirm')}
      </Button>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <Button variant="ghost" icon="arrow_back" onClick={onBack}>
          {tx.t('auth.backToSignIn')}
        </Button>
        <Button
          variant="ghost"
          icon={note ? 'check' : 'refresh'}
          disabled={wait > 0}
          onClick={() => void resend()}
        >
          {wait > 0 ? tx.t('auth.resendIn', { s: wait }) : tx.t('auth.resend')}
        </Button>
      </div>
    </form>
  );
}
