import { useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { signOut } from '../../cloud/auth';
import { readRecoveryKey } from '../../cloud/crypto';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { smooth } from '../../lib/motion';
import { AUTH_FIELD, AuthError, AuthHeading } from './AuthShell';
import { PasswordInput } from './SignIn';

/**
 * The record's key, end-to-end (`cloud/vault.ts`): the recovery key shown once, opening the
 * record with it when the password no longer does, and typing the password on a device that
 * has a session but not the key.
 */

/** "I have saved my recovery key": a tick that must be given. No native checkbox. */
export function SavedTick({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const tx = useI18n();
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      onClick={() => onChange(!on)}
      className="flex items-center gap-3 rounded py-2 text-left text-body text-ink"
    >
      {/* An edge in ink while empty: the sunken well alone vanished on the night canvas. */}
      <span
        className={`grid place-items-center w-6 h-6 shrink-0 rounded-sm border-2 ${
          on ? 'bg-action border-action text-on-action' : 'bg-surface border-ink-3'
        }`}
      >
        {on ? <Icon name="check" className="text-[18px]" /> : null}
      </span>
      {tx.t('vault.saved')}
    </button>
  );
}

/** The recovery key itself, large, with a copy. */
export function RecoveryKeyBox({ recoveryKey }: { recoveryKey: string }) {
  const tx = useI18n();
  const [copied, setCopied] = useState(false);
  return (
    <div className="rounded-md bg-surface-sunken p-4">
      <p className="font-ui text-label uppercase text-ink-3">{tx.t('vault.keyLabel')}</p>
      <p className="mt-2 font-mono text-title-sm tracking-wide text-ink break-words select-all">
        {recoveryKey}
      </p>
      <div className="mt-3">
        <Button
          size="sm"
          variant="secondary"
          icon={copied ? 'check' : 'content_copy'}
          onClick={() =>
            void navigator.clipboard.writeText(recoveryKey).then(
              () => setCopied(true),
              () => undefined,
            )
          }
        >
          {tx.t(copied ? 'vault.copied' : 'vault.copy')}
        </Button>
      </div>
    </div>
  );
}

/** Shown once, after the account's key is made (or made again): nothing goes on until saved. */
export function RecoveryKeyShow({
  recoveryKey,
  onDone,
}: {
  recoveryKey: string;
  onDone: () => void;
}) {
  const tx = useI18n();
  const [saved, setSaved] = useState(false);
  return (
    <div>
      <AuthHeading title={tx.t('vault.keyTitle')} body={tx.t('vault.keyBody')} />
      <div className="mt-8">
        <RecoveryKeyBox recoveryKey={recoveryKey} />
      </div>
      <p className="mt-4 text-body-sm text-ink-3">{tx.t('vault.keyWhere')}</p>
      <div className="mt-4">
        <SavedTick on={saved} onChange={setSaved} />
      </div>
      <Button variant="primary" size="lg" block disabled={!saved} className="mt-6" onClick={onDone}>
        {tx.t('vault.continue')}
      </Button>
    </div>
  );
}

/**
 * The record will not open with the password (it was set anew by email, or from the owner's
 * computer): the recovery key opens it. Without one, the person may start again empty, after
 * being told plainly what that means.
 */
export function UnlockWithKey({
  onOpen,
  onFresh,
}: {
  /** Opens the record with the key as typed; false when it is not this record's. */
  onOpen: (typed: string) => Promise<boolean>;
  onFresh: () => Promise<void>;
}) {
  const tx = useI18n();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const [fresh, setFresh] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!readRecoveryKey(typed)) return setError('vault.keyFormat');
    setBusy(true);
    setError(null);
    const ok = await onOpen(typed).catch(() => false);
    setBusy(false);
    if (!ok) setError('vault.badKey');
  }

  return (
    <div>
      <form onSubmit={(e) => void submit(e)} noValidate>
        <AuthHeading title={tx.t('vault.unlockTitle')} body={tx.t('vault.unlockBody')} />
        <p className="mt-3 text-body-sm text-ink-3">{tx.t('vault.unlockOtherDevice')}</p>
        <div className="mt-8">
          <Field label={tx.t('vault.keyLabel')}>
            {(id) => (
              <TextInput
                id={id}
                value={typed}
                onChange={(e) => {
                  setTyped(e.target.value);
                  setError(null);
                }}
                autoComplete="off"
                autoCapitalize="characters"
                autoCorrect="off"
                spellCheck={false}
                maxLength={64}
                invalid={error !== null}
                className={`${AUTH_FIELD} font-mono`}
              />
            )}
          </Field>
        </div>
        <AuthError message={error ? tx.t(error) : null} />
        <Button type="submit" variant="primary" size="lg" block loading={busy} className="mt-2">
          {tx.t('vault.open')}
        </Button>
      </form>

      <div className="mt-6">
        <AnimatePresence initial={false} mode="wait">
          {fresh ? (
            <motion.div
              key="fresh"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={smooth}
              className="rounded-md border border-danger p-4"
            >
              <p className="font-sans text-title-sm text-ink">{tx.t('vault.freshTitle')}</p>
              <p className="mt-1 text-body-sm text-ink-3">{tx.t('vault.freshBody')}</p>
              <div className="mt-4 flex justify-end gap-2">
                <Button variant="ghost" disabled={busy} onClick={() => setFresh(false)}>
                  {tx.t('common.cancel')}
                </Button>
                <Button
                  variant="danger"
                  loading={busy}
                  onClick={() => {
                    setBusy(true);
                    void onFresh().finally(() => setBusy(false));
                  }}
                >
                  {tx.t('vault.freshYes')}
                </Button>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="ask"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="ghost" onClick={() => setFresh(true)}>
                  {tx.t('vault.noKey')}
                </Button>
                <Button variant="ghost" icon="arrow_back" onClick={() => void signOut()}>
                  {tx.t('auth.backToSignIn')}
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

/**
 * A session on this device, but not the record's key (it was cleared, or kept nowhere): the
 * password opens it. `onSubmit` says whether it did, or why not.
 */
export function PasswordUnlock({
  onSubmit,
  onUseKey,
}: {
  onSubmit: (password: string) => Promise<MessageKey | null>;
  /** The password is forgotten, or no longer opens it: the recovery key, then a new password. */
  onUseKey: () => void;
}) {
  const tx = useI18n();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy || !password) return;
    setBusy(true);
    setError(null);
    const problem = await onSubmit(password).catch(() => 'auth.unavailable' as const);
    setBusy(false);
    if (problem) {
      setError(problem);
      setPassword('');
    }
  }

  return (
    <form onSubmit={(e) => void submit(e)} noValidate>
      <AuthHeading title={tx.t('vault.passwordTitle')} body={tx.t('vault.passwordBody')} />
      <div className="mt-8">
        <Field label={tx.t('auth.password')}>
          {(id) => (
            <PasswordInput
              id={id}
              value={password}
              onChange={setPassword}
              autoComplete="current-password"
              invalid={error !== null}
            />
          )}
        </Field>
      </div>
      <AuthError message={error ? tx.t(error) : null} />
      <Button type="submit" variant="primary" size="lg" block loading={busy} className="mt-2">
        {tx.t('vault.unlock')}
      </Button>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <Button variant="ghost" onClick={onUseKey}>
          {tx.t('vault.useKey')}
        </Button>
        <Button variant="ghost" icon="arrow_back" onClick={() => void signOut()}>
          {tx.t('auth.backToSignIn')}
        </Button>
      </div>
    </form>
  );
}
