import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { App } from '../../app/App';
import { Button } from '../../components/ui/Button';
import { isResetting, signOut, standing, watchSession } from '../../cloud/auth';
import { accountEmpty, begin, beginEmpty, localRecord, readAccount } from '../../cloud/open';
import type { AppState } from '../../domain/types';
import { t, tn, useI18n } from '../../i18n';
import { smooth } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { AuthHeading, AuthShell } from './AuthShell';
import { MoveRecord } from './MoveRecord';
import { NewPassword } from './NewPassword';
import { Forgot, SignIn } from './SignIn';
import { Enroll, Verify } from './TwoFactor';

type Step =
  | { kind: 'checking' }
  | { kind: 'signIn' }
  | { kind: 'forgot' }
  | { kind: 'enroll' }
  | { kind: 'verify' }
  | { kind: 'newPassword' }
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'move'; local: AppState; uid: string }
  | { kind: 'ready' };

/**
 * The way in, when the record is kept in Supabase: the password, the authenticator's code,
 * a new password after a reset link, then the record read whole, and only then the app.
 * Nothing of the record is in memory before the second factor, and nothing is ever kept on
 * the device: the store starts empty and is filled from the account.
 *
 * The screens decide what to show; the database decides what can be read (RLS at aal2).
 */
export function CloudGate() {
  const [step, setStep] = useState<Step>({ kind: 'checking' });
  const started = useRef(false);

  const next = useCallback(async () => {
    try {
      const where = await standing();
      if (where === 'signedOut') return setStep({ kind: 'signIn' });
      if (where === 'enroll') return setStep({ kind: 'enroll' });
      if (where === 'verify') return setStep({ kind: 'verify' });
      if (isResetting()) return setStep({ kind: 'newPassword' });
      setStep({ kind: 'loading' });
      const { tables, uid } = await readAccount();
      if (accountEmpty(tables)) {
        const local = await localRecord();
        if (local) return setStep({ kind: 'move', local, uid });
        await beginEmpty(uid);
      } else {
        begin(tables, uid);
      }
      setStep({ kind: 'ready' });
    } catch (e) {
      console.error('Aura: could not open the record', e);
      setStep({ kind: 'failed' });
    }
  }, []);

  useEffect(() => {
    // Development renders twice; the session is watched and the record opened once.
    if (started.current) return;
    started.current = true;
    watchSession();
    void next();
  }, [next]);

  if (step.kind === 'ready') return <App />;
  if (step.kind === 'checking') return <div className="min-h-[100dvh] bg-canvas" />;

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
            <SignIn onDone={() => void next()} onForgot={() => setStep({ kind: 'forgot' })} />
          ) : step.kind === 'forgot' ? (
            <Forgot onBack={() => setStep({ kind: 'signIn' })} />
          ) : step.kind === 'enroll' ? (
            <Enroll onDone={() => void next()} />
          ) : step.kind === 'verify' ? (
            <Verify onDone={() => void next()} />
          ) : step.kind === 'newPassword' ? (
            <NewPassword
              onDone={() => {
                toast.done(t('auth.passwordSaved'));
                void next();
              }}
            />
          ) : step.kind === 'move' ? (
            <MoveRecord
              local={step.local}
              uid={step.uid}
              onDone={(rows) => {
                toast.done(tn('move.done', rows));
                setStep({ kind: 'ready' });
              }}
              onFresh={() =>
                void beginEmpty(step.uid)
                  .then(() => setStep({ kind: 'ready' }))
                  .catch(() => setStep({ kind: 'failed' }))
              }
            />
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
