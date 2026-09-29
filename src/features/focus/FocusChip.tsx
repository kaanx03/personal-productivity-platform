import { AnimatePresence, motion } from 'motion/react';
import { Icon } from '../../components/ui/Icon';
import { useI18n } from '../../i18n';
import { snappy } from '../../lib/motion';
import { useFocusSession } from './timerStore';
import { useFocusTimer } from './useFocusTimer';

/**
 * The running timer, in the header, on every page but Study — so a session left running
 * is never out of sight, and one press goes back to it. Paused shows too: a paused
 * session is still one you meant to come back to.
 *
 * Whether it shows reads the session's status alone; the ticking countdown lives in the
 * chip itself, so on Study — where it is hidden — nothing in the header ticks.
 */
export function FocusChip({ hidden, onOpen }: { hidden: boolean; onOpen: () => void }) {
  const status = useFocusSession((s) => s.status);
  const show = !hidden && status !== 'idle';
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
          <Chip onOpen={onOpen} />
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function Chip({ onOpen }: { onOpen: () => void }) {
  const t = useFocusTimer();
  const tx = useI18n();
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={tx.t('chip.label', {
        phase: tx.t(`phase.${t.phase}`),
        state: tx.t(t.running ? 'chip.running' : 'chip.paused'),
        time: t.label,
      })}
      className="pressable h-9 px-3 rounded-full bg-surface-sunken hover:bg-surface-sunken-hover flex items-center gap-2 text-ink"
    >
      <Icon name={t.running ? 'timer' : 'pause'} className="text-[16px] text-ink-3" />
      <span className="hidden lg:inline font-ui text-button-sm text-ink-2">
        {tx.t(`phase.${t.phase}`)}
      </span>
      <span className="figure text-num-sm">{t.label}</span>
    </button>
  );
}
