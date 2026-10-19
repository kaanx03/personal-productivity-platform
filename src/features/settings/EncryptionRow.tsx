import { useId, useState, type FormEvent } from 'react';
import { AutoHeight } from '../../components/ui/AutoHeight';
import { Button } from '../../components/ui/Button';
import { Field } from '../../components/ui/Field';
import { SettingRow as Row } from '../../components/ui/SettingRow';
import {
  EMAIL_CODE_LENGTH,
  PASSWORD_MAX,
  keysFor,
  passwordOk,
  setPassword,
} from '../../cloud/auth';
import { passwordOpensVault, replaceRecoveryKey, rewrapForPassword } from '../../cloud/vault';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { toast } from '../../lib/toast';
import { PasswordInput, PasswordRules } from '../auth/SignIn';
import { CodeField } from '../auth/TwoFactor';
import { RecoveryKeyBox, SavedTick } from '../auth/Vault';

/**
 * The record's encryption, from Settings: a new password (the record locked with it again)
 * and a new recovery key (the old one stops working). Each asks the current password first,
 * checked on the device against the vault, so a phone left unlocked is not enough.
 */
export function EncryptionRow() {
  const tx = useI18n();
  const [mode, setMode] = useState<'idle' | 'password' | 'key'>('idle');
  const close = () => setMode('idle');
  return (
    <Row title={tx.t('vault.settingsTitle')} body={tx.t('vault.settingsBody')}>
      <AutoHeight>
        {mode === 'password' ? (
          <ChangePassword onDone={close} />
        ) : mode === 'key' ? (
          <NewKey onDone={close} />
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon="password"
              onClick={() => setMode('password')}
            >
              {tx.t('vault.changePassword')}
            </Button>
            <Button size="sm" variant="secondary" icon="key" onClick={() => setMode('key')}>
              {tx.t('vault.newKey')}
            </Button>
          </div>
        )}
      </AutoHeight>
    </Row>
  );
}

/** The current password's keys, if it is the one the record is locked with. */
async function checked(password: string) {
  const keys = await keysFor(password);
  return keys && (await passwordOpensVault(keys.wrapKey)) ? keys : null;
}

function Problem({ message }: { message: MessageKey | null }) {
  const tx = useI18n();
  return (
    <p role="alert" className="min-h-[19px] mt-3 text-body-sm text-danger-text">
      {message ? tx.t(message) : ''}
    </p>
  );
}

function ChangePassword({ onDone }: { onDone: () => void }) {
  const tx = useI18n();
  const rulesId = useId();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [code, setCode] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function save(nonce?: string) {
    if (busy) return;
    if (!current || !next) return setError('auth.required');
    if (next.length > PASSWORD_MAX) return setError('auth.longPassword');
    if (!passwordOk(next)) return setError('auth.weakPassword');
    setBusy(true);
    setError(null);
    try {
      if (!(await checked(current))) return setError('auth.wrongPassword');
      const changed = await setPassword(next, nonce);
      if (!changed.ok) {
        if ('needsCode' in changed) setNeedsCode(true);
        else setError(changed.message);
        return;
      }
      await rewrapForPassword(changed.keys.wrapKey);
      toast.done(tx.t('vault.passwordChanged'));
      onDone();
    } catch {
      setError('auth.unavailable');
    } finally {
      setBusy(false);
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void save(needsCode ? code : undefined);
  };

  return (
    <form onSubmit={submit} noValidate className="max-w-[400px] space-y-4">
      <Field label={tx.t('vault.currentPassword')}>
        {(id) => (
          <PasswordInput
            id={id}
            value={current}
            onChange={setCurrent}
            autoComplete="current-password"
          />
        )}
      </Field>
      <Field label={tx.t('vault.newPassword')}>
        {(id) => (
          <>
            <PasswordInput
              id={id}
              value={next}
              onChange={setNext}
              autoComplete="new-password"
              describedBy={rulesId}
            />
            <PasswordRules id={rulesId} password={next} />
          </>
        )}
      </Field>
      {needsCode ? (
        <div>
          <p className="mb-3 text-body-sm text-ink-2">{tx.t('vault.codeSent')}</p>
          <CodeField
            code={code}
            length={EMAIL_CODE_LENGTH}
            label={tx.t('auth.emailCode')}
            onChange={(c) => {
              setCode(c);
              setError(null);
            }}
            onComplete={(c) => void save(c)}
            invalid={error !== null}
          />
        </div>
      ) : null}
      <Problem message={error} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" disabled={busy} onClick={onDone}>
          {tx.t('common.cancel')}
        </Button>
        <Button type="submit" variant="primary" loading={busy}>
          {tx.t('vault.savePassword')}
        </Button>
      </div>
    </form>
  );
}

function NewKey({ onDone }: { onDone: () => void }) {
  const tx = useI18n();
  const [password, setValue] = useState('');
  const [made, setMade] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !password) return;
    setBusy(true);
    setError(null);
    try {
      if (!(await checked(password))) return setError('auth.wrongPassword');
      setMade(await replaceRecoveryKey());
      setValue('');
    } catch {
      setError('auth.unavailable');
    } finally {
      setBusy(false);
    }
  }

  if (made) {
    return (
      <div className="max-w-[400px]">
        <p className="mb-4 text-body-sm text-ink-2">{tx.t('vault.keyMade')}</p>
        <RecoveryKeyBox recoveryKey={made} />
        <p className="mt-3 text-body-sm text-ink-3">{tx.t('vault.keyWhere')}</p>
        <div className="mt-3">
          <SavedTick on={saved} onChange={setSaved} />
        </div>
        <div className="mt-3 flex justify-end">
          <Button variant="primary" disabled={!saved} onClick={onDone}>
            {tx.t('vault.continue')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="max-w-[400px]">
      <p className="mb-4 text-body-sm text-ink-2">{tx.t('vault.newKeyBody')}</p>
      <Field label={tx.t('vault.currentPassword')}>
        {(id) => (
          <PasswordInput
            id={id}
            value={password}
            onChange={setValue}
            autoComplete="current-password"
          />
        )}
      </Field>
      <Problem message={error} />
      <div className="flex justify-end gap-2">
        <Button variant="ghost" disabled={busy} onClick={onDone}>
          {tx.t('common.cancel')}
        </Button>
        <Button type="submit" variant="primary" loading={busy}>
          {tx.t('vault.make')}
        </Button>
      </div>
    </form>
  );
}
