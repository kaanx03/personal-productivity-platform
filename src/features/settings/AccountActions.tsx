import { useEffect, useState, type FormEvent } from 'react';
import { AutoHeight } from '../../components/ui/AutoHeight';
import { Button } from '../../components/ui/Button';
import { SettingRow as Row } from '../../components/ui/SettingRow';
import { currentEmail, removeAuthenticator, signOut, verifiedFactor } from '../../cloud/auth';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { toast } from '../../lib/toast';
import { CODE_LENGTH, CodeField, Enroll } from '../auth/TwoFactor';

/** Who is signed in, and signing out, on this device or on every one at once. */
export function AccountActions() {
  const tx = useI18n();
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    void currentEmail().then(setEmail);
  }, []);
  return (
    <>
      {email ? (
        <p className="mb-3 text-body-sm text-ink-2 break-all">
          {tx.t('cloud.signedInAs', { email })}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" icon="logout" onClick={() => void signOut()}>
          {tx.t('auth.signOut')}
        </Button>
        <Button variant="ghost" onClick={() => void signOut('global')}>
          {tx.t('cloud.signOutAll')}
        </Button>
      </div>
    </>
  );
}

/**
 * Two-step sign-in: a code from an authenticator app on top of the password, each person's
 * choice. Set up here (the QR code, the key, the first code), and turned off with a code,
 * so a session left open somewhere cannot turn it off alone. The row grows and shrinks with
 * what it shows (`AutoHeight`).
 */
export function TwoStepRow() {
  const tx = useI18n();
  // Not known until the server answers: the button waits for it.
  const [on, setOn] = useState<boolean | null>(null);
  const [mode, setMode] = useState<'idle' | 'setUp' | 'turnOff'>('idle');

  useEffect(() => {
    verifiedFactor()
      .then((f) => setOn(f !== null))
      .catch(() => setOn(null));
  }, []);

  return (
    <Row title={tx.t('twofa.title')} body={tx.t(on ? 'twofa.onBody' : 'twofa.offBody')}>
      <AutoHeight>
        {mode === 'setUp' ? (
          <div className="max-w-[400px]">
            <Enroll
              onDone={() => {
                setOn(true);
                setMode('idle');
                toast.done(tx.t('twofa.on'));
              }}
              onCancel={() => setMode('idle')}
            />
          </div>
        ) : mode === 'turnOff' ? (
          <TurnOff
            onDone={() => {
              setOn(false);
              setMode('idle');
              toast.done(tx.t('twofa.off'));
            }}
            onCancel={() => setMode('idle')}
          />
        ) : (
          <Button
            size="sm"
            variant="secondary"
            icon="verified_user"
            disabled={on === null}
            onClick={() => setMode(on ? 'turnOff' : 'setUp')}
          >
            {tx.t(on ? 'twofa.turnOff' : 'twofa.setUp')}
          </Button>
        )}
      </AutoHeight>
    </Row>
  );
}

function TurnOff({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const tx = useI18n();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function check(c = code) {
    if (busy) return;
    if (c.length !== CODE_LENGTH) return setError('auth.codeLength');
    setBusy(true);
    setError(null);
    const ok = await removeAuthenticator(c);
    setBusy(false);
    if (ok) onDone();
    else {
      setError('auth.badCode');
      setCode('');
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void check();
  };

  return (
    <form onSubmit={submit} noValidate className="max-w-[400px]">
      <p className="text-body-sm text-ink-2">{tx.t('twofa.turnOffBody')}</p>
      <div className="mt-4">
        <CodeField
          code={code}
          onChange={(c) => {
            setCode(c);
            setError(null);
          }}
          onComplete={(c) => void check(c)}
          invalid={error !== null}
        />
      </div>
      <p role="alert" className="min-h-[19px] mt-3 text-body-sm text-danger-text">
        {error ? tx.t(error) : ''}
      </p>
      <div className="mt-2 flex justify-end gap-2">
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          {tx.t('common.cancel')}
        </Button>
        <Button type="submit" variant="secondary" loading={busy}>
          {tx.t('twofa.turnOff')}
        </Button>
      </div>
    </form>
  );
}
