import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/Field';
import {
  cancelEnrolment,
  checkCode,
  signOut,
  startEnrolment,
  verifiedFactor,
  type Enrolment,
} from '../../cloud/auth';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { AuthError, AuthHeading } from './AuthShell';

/** The authenticator's code. */
export const CODE_LENGTH = 6;

/**
 * A code: the authenticator's six digits, or the eight an email carries. Digits only,
 * offered by the phone's keyboard and by its one-time-code autofill; the last digit sends it.
 */
export function CodeField({
  code,
  onChange,
  onComplete,
  invalid,
  length = CODE_LENGTH,
  label,
  autoFocus = true,
}: {
  code: string;
  onChange: (c: string) => void;
  onComplete: (c: string) => void;
  invalid: boolean;
  length?: number;
  label?: string;
  autoFocus?: boolean;
}) {
  const tx = useI18n();
  return (
    <Field label={label ?? tx.t('auth.code')}>
      {(id) => (
        <TextInput
          id={id}
          value={code}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={length}
          invalid={invalid}
          autoFocus={autoFocus}
          onChange={(e) => {
            const digits = e.target.value.replace(/\D/g, '').slice(0, length);
            onChange(digits);
            if (digits.length === length) onComplete(digits);
          }}
          className="h-14 text-center !text-title-lg figure tracking-[0.3em]"
        />
      )}
    </Field>
  );
}

/** Checks an authenticator code against a factor; what the screens below share. */
function useCodeCheck(factorId: string | null, onDone: () => void) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function check(c = code) {
    if (busy || !factorId) return;
    if (c.length !== CODE_LENGTH) {
      setError('auth.codeLength');
      return;
    }
    setBusy(true);
    setError(null);
    const ok = await checkCode(factorId, c);
    setBusy(false);
    if (ok) onDone();
    else {
      setError('auth.badCode');
      setCode('');
    }
  }
  return { code, setCode, busy, error, setError, check };
}

/** "Back to sign in": the first factor is let go too, so the next person starts clean. */
function BackToSignIn() {
  const tx = useI18n();
  return (
    <div className="mt-3 flex justify-center">
      <Button variant="ghost" icon="arrow_back" onClick={() => void signOut()}>
        {tx.t('auth.backToSignIn')}
      </Button>
    </div>
  );
}

/**
 * Setting up the authenticator, from Settings: the QR code to scan, the same key as text,
 * and the code that proves the app has it. Cancel removes the half-made setup.
 */
export function Enroll({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const tx = useI18n();
  const [enrolment, setEnrolment] = useState<Enrolment | null>(null);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);
  // Development renders twice; two enrolments at once would clash over the name.
  const started = useRef(false);
  const form = useCodeCheck(enrolment?.factorId ?? null, onDone);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    startEnrolment()
      .then(setEnrolment)
      .catch(() => setFailed(true));
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.check();
  };

  return (
    <form onSubmit={submit} noValidate>
      <p className="text-body-sm text-ink-2">{tx.t('auth.enrollBody')}</p>
      <div className="mt-5 flex flex-col items-center gap-4">
        {/* The QR code on white in either theme: a scanner wants dark on light. */}
        <div className="grid place-items-center w-[208px] h-[208px] rounded-md bg-white p-3">
          {enrolment ? (
            <img src={enrolment.qr} alt={tx.t('auth.qr')} className="w-full h-full" />
          ) : null}
        </div>
        {enrolment ? (
          <div className="w-full text-center">
            <p className="font-ui text-label uppercase text-ink-3">{tx.t('auth.secret')}</p>
            <div className="mt-2 flex items-center justify-center gap-2">
              <code className="font-mono text-body-sm text-ink break-all select-all">
                {enrolment.secret.replace(/(.{4})/g, '$1 ').trim()}
              </code>
              <Button
                size="sm"
                variant="ghost"
                icon={copied ? 'check' : 'content_copy'}
                onClick={() =>
                  void navigator.clipboard.writeText(enrolment.secret).then(() => setCopied(true))
                }
              >
                {tx.t(copied ? 'auth.copied' : 'auth.copy')}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
      <div className="mt-6">
        <CodeField
          code={form.code}
          onChange={(c) => {
            form.setCode(c);
            form.setError(null);
          }}
          onComplete={(c) => void form.check(c)}
          invalid={form.error !== null}
          autoFocus={false}
        />
      </div>
      <AuthError
        message={failed ? tx.t('auth.unavailable') : form.error ? tx.t(form.error) : null}
      />
      <div className="mt-2 flex justify-end gap-2">
        <Button
          variant="ghost"
          disabled={form.busy}
          onClick={() => {
            if (enrolment) void cancelEnrolment(enrolment.factorId);
            onCancel();
          }}
        >
          {tx.t('common.cancel')}
        </Button>
        <Button type="submit" variant="primary" loading={form.busy} disabled={!enrolment}>
          {tx.t('auth.verify')}
        </Button>
      </div>
    </form>
  );
}

/** A sign-in on an account with an authenticator: the code from the app. */
export function Verify({ onDone }: { onDone: () => void }) {
  const tx = useI18n();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const form = useCodeCheck(factorId, onDone);

  useEffect(() => {
    verifiedFactor()
      .then(setFactorId)
      .catch(() => setFailed(true));
  }, []);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void form.check();
  };

  return (
    <form onSubmit={submit} noValidate>
      <AuthHeading title={tx.t('auth.verifyTitle')} body={tx.t('auth.verifyBody')} />
      <div className="mt-8">
        <CodeField
          code={form.code}
          onChange={(c) => {
            form.setCode(c);
            form.setError(null);
          }}
          onComplete={(c) => void form.check(c)}
          invalid={form.error !== null}
        />
      </div>
      <AuthError
        message={failed ? tx.t('auth.unavailable') : form.error ? tx.t(form.error) : null}
      />
      <Button
        type="submit"
        variant="primary"
        size="lg"
        block
        loading={form.busy}
        disabled={!factorId}
        className="mt-2"
      >
        {tx.t('auth.verify')}
      </Button>
      <BackToSignIn />
    </form>
  );
}
