import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { welcomePhoto } from '../../assets/backgrounds';
import { Button } from '../../components/ui/Button';
import { smooth } from '../../lib/motion';

/**
 * The frame every sign-in screen sits in, the welcome's: the photograph on the left half
 * from `md` up, and on paper the mark and one column of words. On a phone the photograph
 * is left out, so the fields sit high and the keyboard does not cover them. The column
 * keeps clear of the notch and the home bar (`safe-area-inset`).
 */
export function AuthShell({ children }: { children: ReactNode }) {
  const photo = welcomePhoto();
  return (
    <div className="min-h-[100dvh] grid md:grid-cols-2 bg-canvas">
      <motion.div
        className="hidden md:block relative overflow-hidden bg-surface-sunken"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={smooth}
      >
        {photo ? (
          <img
            src={photo.src}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
            style={{ objectPosition: photo.position }}
          />
        ) : null}
      </motion.div>

      <div className="flex flex-col px-6 md:px-12 lg:px-16 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))]">
        <span className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-ink" />
          <span className="font-display text-[19px] leading-none tracking-[-0.02em] text-ink">
            Aura
          </span>
        </span>
        <div className="flex-1 flex flex-col justify-center w-full max-w-[400px] py-10">
          {children}
        </div>
      </div>
    </div>
  );
}

/** A screen's headline and its line under it. */
export function AuthHeading({ title, body }: { title: string; body?: string }) {
  return (
    <>
      <h1 className="font-display text-display-sm text-ink">{title}</h1>
      {body ? <p className="mt-3 text-body text-ink-3">{body}</p> : null}
    </>
  );
}

/** What went wrong, under the fields. The line is always there, so nothing moves. */
export function AuthError({ message }: { message: string | null }) {
  return (
    <p role="alert" className="min-h-[19px] mt-4 text-body-sm text-danger-text">
      {message ?? ''}
    </p>
  );
}

/** A text field for these screens: taller, and at the size a phone does not zoom into. */
export const AUTH_FIELD = 'h-12 !text-field';

/** The way to the other screen under the button: "New to Aura? Create an account". */
export function AuthSwitch({
  question,
  action,
  onClick,
}: {
  question: string;
  action: string;
  onClick: () => void;
}) {
  return (
    <p className="mt-6 flex flex-wrap items-center justify-center gap-x-1 text-body-sm text-ink-3">
      <span>{question}</span>
      <Button variant="ghost" size="sm" onClick={onClick}>
        {action}
      </Button>
    </p>
  );
}
