import { motion } from 'motion/react';
import { Button } from '../components/ui/Button';
import { PHASE_LABEL } from '../domain/pomodoro';
import { smooth } from '../lib/motion';
import { useFocusTimer } from '../features/focus/useFocusTimer';

/**
 * The focus timer's countdown, with Start and Pause. The session is shared with the main
 * window (`timerStore`, kept in `localStorage`), which ends each phase and credits it; the
 * widget only shows it and starts or pauses it.
 */
export function FocusWidget() {
  const t = useFocusTimer();
  return (
    <div className="h-full flex flex-col">
      <p className="mt-1 font-ui text-meta text-ink-3">
        {PHASE_LABEL[t.phase]} ·{' '}
        {t.running ? 'running' : t.status === 'paused' ? 'paused' : 'ready'}
      </p>
      <p className="figure text-num-2xl text-ink mt-1">{t.label}</p>
      <div className="mt-2 h-1 rounded-full bg-surface-sunken overflow-hidden">
        <motion.div
          className="h-full rounded-full bg-ink"
          initial={false}
          animate={{ width: `${t.progress * 100}%` }}
          transition={smooth}
        />
      </div>
      <div className="mt-auto">
        {t.running ? (
          <Button icon="pause" className="w-full" onClick={t.pause}>
            Pause
          </Button>
        ) : (
          <Button variant="primary" icon="play_arrow" className="w-full" onClick={t.start}>
            {t.status === 'paused' ? 'Resume' : 'Start'}
          </Button>
        )}
      </div>
    </div>
  );
}
