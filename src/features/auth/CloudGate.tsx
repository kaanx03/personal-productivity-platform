import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { App } from '../../app/App';
import { Button } from '../../components/ui/Button';
import {
  askNewPassword,
  confirmEmail,
  confirmRecovery,
  currentUserId,
  keysFor,
  resendConfirmation,
  setPassword,
  signOut,
  standing,
  takePasswordKeys,
  watchSession,
} from '../../cloud/auth';
import type { PasswordKeys } from '../../cloud/crypto';
import { accountEmpty, begin, beginEmpty, readAccount } from '../../cloud/open';
import { WrongKeyError } from '../../cloud/record';
import {
  createVault,
  lock,
  openFromDevice,
  openWithPassword,
  openWithRecovery,
  rewrapForPassword,
  startFresh,
  vaultExists,
} from '../../cloud/vault';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { smooth } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { AuthHeading, AuthShell } from './AuthShell';
import { EmailCode } from './EmailCode';
import { Forgot, NewPassword } from './Recover';
import { SignIn } from './SignIn';
import { SignUp } from './SignUp';
import { Verify } from './TwoFactor';
import { PasswordUnlock, RecoveryKeyShow, UnlockWithKey } from './Vault';

/**
 * Where the gate is going once the person is through: into the record (the usual way), or,
 * for a forgotten password, to the recovery key and a new password.
 */
type Purpose = 'open' | 'recover';

type Step =
  | { kind: 'checking' }
  | { kind: 'signIn'; email?: string }
  | { kind: 'signUp'; email?: string }
  /** The code that confirms a new account; `justSent` when one went a moment ago. */
  | { kind: 'confirm'; email: string; justSent: boolean }
  | { kind: 'forgot'; email?: string }
  | { kind: 'recover'; email: string }
  | { kind: 'verify'; purpose: Purpose }
  /** A session here, but not the record's key: the password opens it. */
  | { kind: 'password' }
  /** The password does not open the record: the recovery key does. */
  | { kind: 'unlock'; purpose: Purpose }
  /** A new password; `fresh` when the record starts again empty, with a new key. */
  | { kind: 'newPassword'; fresh: boolean }
  /** A new recovery key, shown once. */
  | { kind: 'recoveryKey'; recoveryKey: string }
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'ready' };

/**
 * The way in, when the record is kept in Supabase: sign in or make an account (confirmed by
 * a code by email), the authenticator's code if one is set up, then the record's key, the
 * record read whole and opened, and only then the app. A forgotten password goes the same
 * way: a code by email, the authenticator, the recovery key, a new password.
 *
 * The record is end-to-end encrypted (`cloud/crypto.ts`, `cloud/vault.ts`). Its key comes
 * from this device, where it was kept the last time; or from the password just typed; or,
 * when the password no longer opens it, from the recovery key. A new account's key is made
 * once its email is confirmed, and its recovery key shown before anything else.
 *
 * Nothing of the record is in memory before that, and nothing of it is kept on the device:
 * the store starts empty and is filled from the account. A new account opens empty, on the
 * setup. The screens decide what to show; the database decides what can be read (RLS: a
 * person's own rows, and only once an authenticator they set up has been given), and only
 * the key can read it.
 */
export function CloudGate() {
  const tx = useI18n();
  const [step, setStep] = useState<Step>({ kind: 'checking' });
  const started = useRef(false);
  // The keys of a password that signed in but does not open the record: once the recovery
  // key has, the record is locked with them again.
  const held = useRef<PasswordKeys | null>(null);

  const load = useCallback(async () => {
    setStep({ kind: 'loading' });
    try {
      const { tables, uid } = await readAccount();
      if (accountEmpty(tables)) await beginEmpty(uid);
      else begin(tables, uid);
      setStep({ kind: 'ready' });
    } catch (e) {
      if (e instanceof WrongKeyError) {
        // This device's key is not the record's any more (it was started again elsewhere).
        await lock();
        setStep({ kind: 'password' });
        return;
      }
      console.error('Aura: could not open the record', e);
      setStep({ kind: 'failed' });
    }
  }, []);

  /** Opens the record with a password's keys: or makes its vault, or asks for the recovery key. */
  const openWith = useCallback(
    async (keys: PasswordKeys) => {
      const uid = await currentUserId();
      const opened = await openWithPassword(keys.wrapKey, uid);
      if (opened === 'opened') return load();
      if (opened === 'none') {
        return setStep({ kind: 'recoveryKey', recoveryKey: await createVault(keys.wrapKey, uid) });
      }
      held.current = keys;
      setStep({ kind: 'unlock', purpose: 'open' });
    },
    [load],
  );

  const next = useCallback(
    async (purpose: Purpose = 'open') => {
      try {
        const where = await standing();
        if (where === 'signedOut') return setStep({ kind: 'signIn' });
        if (where === 'verify') return setStep({ kind: 'verify', purpose });
        const uid = await currentUserId();
        if (purpose === 'recover') {
          if (await openFromDevice(uid)) return setStep({ kind: 'newPassword', fresh: false });
          if (!(await vaultExists())) return setStep({ kind: 'newPassword', fresh: true });
          return setStep({ kind: 'unlock', purpose: 'recover' });
        }
        if (await openFromDevice(uid)) return load();
        const keys = takePasswordKeys();
        if (!keys) return setStep({ kind: 'password' });
        await openWith(keys);
      } catch (e) {
        console.error('Aura: could not open the record', e);
        setStep({ kind: 'failed' });
      }
    },
    [load, openWith],
  );

  useEffect(() => {
    // Development renders twice; the session is watched and the record opened once.
    if (started.current) return;
    started.current = true;
    watchSession();
    void next();
  }, [next]);

  /** The new password, after a forgotten one: given to the account, and the record locked with it. */
  async function saveNewPassword(password: string, fresh: boolean): Promise<MessageKey | null> {
    const changed = await setPassword(password);
    if (!changed.ok) return 'message' in changed ? changed.message : 'auth.sessionEnded';
    if (fresh) {
      const recoveryKey = await startFresh(changed.keys.wrapKey, await currentUserId());
      setStep({ kind: 'recoveryKey', recoveryKey });
    } else {
      await rewrapForPassword(changed.keys.wrapKey);
      toast.done(tx.t('auth.passwordSaved'));
      void load();
    }
    return null;
  }

  /** The password typed on a device with a session but not the key. */
  async function unlockWithPassword(password: string): Promise<MessageKey | null> {
    const keys = await keysFor(password);
    if (!keys) return 'auth.sessionEnded';
    const opened = await openWithPassword(keys.wrapKey, await currentUserId());
    if (opened === 'wrong') return 'auth.wrongPassword';
    if (opened === 'none') {
      setStep({
        kind: 'recoveryKey',
        recoveryKey: await createVault(keys.wrapKey, await currentUserId()),
      });
    } else {
      void load();
    }
    return null;
  }

  if (step.kind === 'ready') return <App />;
  if (step.kind === 'checking') return <div className="min-h-[100dvh] bg-canvas" />;

  const toSignIn = (email?: string) => setStep({ kind: 'signIn', email });

  return (
    <AuthShell>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step.kind}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={smooth}
        >
          {step.kind === 'signIn' ? (
            <SignIn
              initialEmail={step.email}
              onDone={() => void next()}
              onUnconfirmed={(email) => setStep({ kind: 'confirm', email, justSent: false })}
              onForgot={(email) => setStep({ kind: 'forgot', email })}
              onSignUp={(email) => setStep({ kind: 'signUp', email })}
            />
          ) : step.kind === 'signUp' ? (
            <SignUp
              initialEmail={step.email}
              onSent={(email) => setStep({ kind: 'confirm', email, justSent: true })}
              onSignIn={toSignIn}
            />
          ) : step.kind === 'confirm' ? (
            <EmailCode
              body={tx.t('auth.confirmBody', { email: step.email })}
              justSent={step.justSent}
              onCheck={async (code) => {
                const result = await confirmEmail(step.email, code);
                if (result.ok) void next();
                return result;
              }}
              onResend={() => resendConfirmation(step.email)}
              onBack={() => toSignIn(step.email)}
            />
          ) : step.kind === 'forgot' ? (
            <Forgot
              initialEmail={step.email}
              onSent={(email) => setStep({ kind: 'recover', email })}
              onBack={() => toSignIn(step.email)}
            />
          ) : step.kind === 'recover' ? (
            <EmailCode
              body={tx.t('auth.recoverBody', { email: step.email })}
              justSent
              onCheck={async (code) => {
                const result = await confirmRecovery(step.email, code);
                if (result.ok) void next('recover');
                return result;
              }}
              onResend={() => askNewPassword(step.email)}
              onBack={() => toSignIn(step.email)}
            />
          ) : step.kind === 'verify' ? (
            <Verify onDone={() => void next(step.purpose)} />
          ) : step.kind === 'password' ? (
            <PasswordUnlock
              onSubmit={unlockWithPassword}
              onUseKey={() => setStep({ kind: 'unlock', purpose: 'recover' })}
            />
          ) : step.kind === 'unlock' ? (
            <UnlockWithKey
              onOpen={async (typed) => {
                const ok = await openWithRecovery(typed, await currentUserId());
                if (!ok) return false;
                if (step.purpose === 'recover') {
                  setStep({ kind: 'newPassword', fresh: false });
                } else {
                  // The password that signed in is the account's: the record is locked with it again.
                  if (held.current) await rewrapForPassword(held.current.wrapKey);
                  held.current = null;
                  void load();
                }
                return true;
              }}
              onFresh={async () => {
                if (step.purpose === 'recover' || !held.current) {
                  setStep({ kind: 'newPassword', fresh: true });
                  return;
                }
                const recoveryKey = await startFresh(held.current.wrapKey, await currentUserId());
                held.current = null;
                setStep({ kind: 'recoveryKey', recoveryKey });
              }}
            />
          ) : step.kind === 'newPassword' ? (
            <NewPassword onSave={(password) => saveNewPassword(password, step.fresh)} />
          ) : step.kind === 'recoveryKey' ? (
            <RecoveryKeyShow recoveryKey={step.recoveryKey} onDone={() => void load()} />
          ) : step.kind === 'loading' ? (
            <Loading />
          ) : (
            <Failed onRetry={() => void next()} />
          )}
        </motion.div>
      </AnimatePresence>
    </AuthShell>
  );
}

function Loading() {
  const tx = useI18n();
  return (
    <p role="status" className="text-body text-ink-3">
      {tx.t('auth.loading')}
    </p>
  );
}

function Failed({ onRetry }: { onRetry: () => void }) {
  const tx = useI18n();
  return (
    <div>
      <AuthHeading title={tx.t('auth.loadFailed')} />
      <div className="mt-8 flex items-center gap-3">
        <Button variant="primary" size="lg" icon="refresh" onClick={onRetry}>
          {tx.t('auth.retry')}
        </Button>
        <Button variant="ghost" size="lg" onClick={() => void signOut()}>
          {tx.t('auth.signOut')}
        </Button>
      </div>
    </div>
  );
}

/** A web build made without its Supabase settings: say so rather than keep data locally. */
export function NotConnected() {
  const tx = useI18n();
  return (
    <AuthShell>
      <AuthHeading title={tx.t('auth.notConnected')} />
    </AuthShell>
  );
}
