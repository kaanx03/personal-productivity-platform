import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { Button, IconButton } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { onTop, trapTab } from '../../components/ui/focusTrap';
import { meditationOn, sittingLeft, type Sitting } from '../../domain/meditation';
import { clock } from '../../domain/pomodoro';
import { useI18n } from '../../i18n';
import { ringBell } from '../../lib/bell';
import { SHORT_MS, canVibrate as deviceCanVibrate, vibrate } from '../../lib/haptics';
import { bouncy, smooth } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';
import { useNow } from '../focus/useFocusTimer';
import { useMeditationMinutes } from '../habits/useHabitLogs';
import { useMeditation } from './session';

const R = 46;
const C = 2 * Math.PI * R;

const canVibrate = deviceCanVibrate();

/**
 * A meditation: one screen, the time left and a slow breath behind it, nothing else to look
 * at.
 *
 * It covers the window (portalled to `<body>`, as every sheet is), begun from Today or from
 * the Meditation page. A soft bell and, where the device can, a vibration mark the beginning
 * and the end, so the eyes can stay closed; each has its switch here. The screen is kept
 * awake while it is open. Leaving early keeps the whole minutes sat: the time was spent.
 */
export function MeditationSession() {
  const open = useMeditation((s) => s.open);
  return createPortal(
    <AnimatePresence>{open ? <Screen key="meditation" /> : null}</AnimatePresence>,
    document.body,
  );
}

function Screen() {
  const tx = useI18n();
  const open = useMeditation((s) => s.open);
  const live = useMeditation((s) => s.sitting);
  const liveFinished = useMeditation((s) => s.finished);
  // Closing drops the sitting at once, but the screen fades out over a spring: it keeps
  // showing the sitting as it was rather than reading one that is gone.
  const kept = useRef({ sitting: live, finished: liveFinished });
  if (open) kept.current = { sitting: live, finished: liveFinished };
  const { sitting, finished } = kept.current;
  const { bell, haptics } = useAppStore((s) => s.data.prefs);
  const setPrefs = useAppStore((s) => s.setPrefs);
  const root = useRef<HTMLDivElement>(null);

  // Stable: it reads the store, and `tx` only for the words.
  const leave = useRef<() => void>(() => undefined);
  leave.current = () => {
    const minutes = useMeditation.getState().close();
    if (minutes > 0) toast.done(tx.t('meditation.kept', { time: tx.duration(minutes) }));
  };

  // The page under it does not scroll, focus comes back where it was, and the screen stays
  // on while it is open (where the browser can keep it on).
  useEffect(() => {
    const returnTo = document.activeElement as HTMLElement | null;
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    let lock: WakeLockSentinel | null = null;
    const keepAwake = () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return;
      navigator.wakeLock.request('screen').then(
        (l) => (lock = l),
        () => undefined,
      );
    };
    keepAwake();
    document.addEventListener('visibilitychange', keepAwake);
    // The keys answer wherever focus is: Tab stays on this screen, and Escape (and so the
    // Android app's back button) leaves it.
    const keys = (e: KeyboardEvent) => {
      const el = root.current;
      if (!el) return;
      if (e.key === 'Escape' && onTop(el)) {
        e.stopPropagation();
        leave.current();
        return;
      }
      trapTab(e, el);
    };
    document.addEventListener('keydown', keys, true);
    return () => {
      document.removeEventListener('keydown', keys, true);
      document.removeEventListener('visibilitychange', keepAwake);
      void lock?.release().catch(() => undefined);
      document.body.style.overflow = overflow;
      returnTo?.focus?.({ preventScroll: true });
    };
  }, []);

  if (!sitting) return null;
  return (
    <motion.div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={tx.t('nav.meditation')}
      // While it fades out nothing on it answers.
      className={`fixed inset-0 z-[55] bg-canvas flex flex-col select-none ${
        open ? '' : 'pointer-events-none'
      }`}
      style={{ willChange: 'opacity' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={smooth}
    >
      <header className="shrink-0 flex items-center gap-1 px-3 sm:px-5 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
        <IconButton
          still
          icon="close"
          label={tx.t(finished === null ? 'meditation.end' : 'meditation.close')}
          onClick={() => leave.current()}
        />
        <span className="flex-1" />
        {/* Switched on, each gives one at once: whether the device can is known straight away. */}
        <IconButton
          still
          icon={bell ? 'volume_up' : 'volume_off'}
          label={tx.t(bell ? 'meditation.bellOn' : 'meditation.bellOff')}
          aria-pressed={bell}
          onClick={() => {
            if (!bell) ringBell();
            setPrefs({ bell: !bell });
          }}
        />
        {canVibrate ? (
          <IconButton
            still
            icon={haptics ? 'mobile_vibrate' : 'mobile_off'}
            label={tx.t(haptics ? 'meditation.vibrateOn' : 'meditation.vibrateOff')}
            aria-pressed={haptics}
            onClick={() => {
              if (!haptics) vibrate(SHORT_MS);
              setPrefs({ haptics: !haptics });
            }}
          />
        ) : null}
      </header>

      <div className="relative flex-1 min-h-0">
        <AnimatePresence mode="wait" initial={false}>
          {finished === null ? (
            <Stage key="sit">
              <Sit sitting={sitting} />
            </Stage>
          ) : (
            <Stage key="done">
              <Done minutes={finished} sitting={sitting} onClose={() => leave.current()} />
            </Stage>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

function Stage({ children }: { children: ReactNode }) {
  return (
    <motion.div
      className="absolute inset-0 flex flex-col items-center justify-center px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={smooth}
    >
      {children}
    </motion.div>
  );
}

/** The time left, the ring closing round it, and the breath behind it. */
function Sit({ sitting }: { sitting: Sitting }) {
  const tx = useI18n();
  const pause = useMeditation((s) => s.pause);
  const resume = useMeditation((s) => s.resume);
  const finish = useMeditation((s) => s.finish);
  const running = sitting.endsAt !== null;
  const left = sittingLeft(sitting, useNow(sitting.endsAt));
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => button.current?.focus({ preventScroll: true }), []);
  // The deadline is the state (`Sitting`): a phone that slept finishes as it wakes.
  useEffect(() => {
    if (running && left <= 0) finish();
  }, [running, left, finish]);

  return (
    <>
      <div className="relative w-[min(72vw,320px)] aspect-square">
        {/* In for four seconds, out for six; held still while paused. A CSS loop of the
            transform alone, so the compositor draws it by itself. */}
        <span
          aria-hidden="true"
          className="breathe absolute inset-[9%] rounded-full bg-surface-sunken"
          style={{ animationPlayState: running ? 'running' : 'paused' }}
        />
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            strokeWidth="1.25"
            className="stroke-hairline-strong"
          />
          {/* Ink: time sat is a total, not progress toward a goal. */}
          <motion.circle
            cx="50"
            cy="50"
            r={R}
            fill="none"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeDasharray={C}
            initial={false}
            animate={{ strokeDashoffset: C * (left / sitting.lengthMs) }}
            transition={smooth}
            style={{ stroke: 'rgb(var(--c-ink))' }}
          />
        </svg>
        <div className="absolute inset-0 grid place-content-center">
          <span className="figure text-num-3xl text-ink" role="timer">
            {clock(left)}
          </span>
          <span className="mt-1 font-ui text-meta text-ink-3">
            {running
              ? tx.t('meditation.of', { time: tx.duration(sitting.lengthMs / 60_000) })
              : tx.t('meditation.paused')}
          </span>
        </div>
      </div>
      <Button
        ref={button}
        still
        size="lg"
        variant="secondary"
        icon={running ? 'pause' : 'play_arrow'}
        className="mt-10 w-[148px]"
        onClick={running ? pause : resume}
      >
        {tx.t(running ? 'meditation.pause' : 'meditation.resume')}
      </Button>
    </>
  );
}

/** A quiet end: what was sat, the day's total when there was more, again or close. */
function Done({
  minutes,
  sitting,
  onClose,
}: {
  minutes: number;
  sitting: Sitting;
  onClose: () => void;
}) {
  const tx = useI18n();
  const begin = useMeditation((s) => s.begin);
  const total = meditationOn(useMeditationMinutes(), sitting.key);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus({ preventScroll: true }), []);

  return (
    <>
      <motion.span
        className="grid place-items-center w-14 h-14 rounded-full bg-action text-on-action shadow-raise"
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={bouncy}
        aria-hidden="true"
      >
        <Icon name="check" className="text-[28px]" />
      </motion.span>
      <h2 className="mt-6 font-display text-display-sm text-ink" role="status">
        {tx.tn('meditation.done', minutes)}
      </h2>
      {total > minutes ? (
        <p className="mt-2 text-body text-ink-3">
          {tx.t('meditation.today', { time: tx.duration(total) })}
        </p>
      ) : null}
      <div className="mt-8 flex items-center gap-2">
        <Button
          still
          size="lg"
          variant="secondary"
          icon="replay"
          onClick={() => begin(sitting.lengthMs / 60_000)}
        >
          {tx.t('meditation.again')}
        </Button>
        <Button ref={button} still size="lg" variant="primary" onClick={onClose}>
          {tx.t('meditation.close')}
        </Button>
      </div>
    </>
  );
}
