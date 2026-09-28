import { AnimatePresence, motion } from 'motion/react';
import { Icon } from '../../components/ui/Icon';
import { PHASE_LABEL } from '../../domain/pomodoro';
import { snappy } from '../../lib/motion';
import { useFocusTimer } from './useFocusTimer';

/**
 * The running timer, in the header, on every page but Study — so a session left running
 * is never out of sight, and one press goes back to it. Paused shows too: a paused
 * session is still one you meant to come back to.
 */
export function FocusChip({ hidden, onOpen }: { hidden: boolean; onOpen: () => void }) {
  const t = useFocusTimer();
  const show = !hidden && t.status !== 'idle';
  return (
    <AnimatePresence initial={false}>
      {show ? (
        <motion.div
          key="chip"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={snappy}
        >
          <button
            type="button"
            onClick={onOpen}
            aria-label={`${PHASE_LABEL[t.phase]} ${t.running ? 'running' : 'paused'}, ${t.label} left. Open Study`}
            className="pressable h-9 px-3 rounded-full bg-surface-sunken hover:bg-surface-sunken-hover flex items-center gap-2 text-ink"
          >
            <Icon name={t.running ? 'timer' : 'pause'} className="text-[16px] text-ink-3" />
            <span className="hidden lg:inline font-ui text-button-sm text-ink-2">
              {PHASE_LABEL[t.phase]}
            </span>
            <span className="figure text-num-sm">{t.label}</span>
          </button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
