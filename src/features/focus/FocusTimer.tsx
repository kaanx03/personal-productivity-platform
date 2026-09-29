import { AnimatePresence, motion } from 'motion/react';
import { Button } from '../../components/ui/Button';
import { Segmented } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { roundInCycle, type PomodoroPhase } from '../../domain/pomodoro';
import { useI18n } from '../../i18n';
import { snappy } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';
import { useFocusTimer } from './useFocusTimer';

const R = 45;
const C = 2 * Math.PI * R;

/**
 * The focus timer.
 *
 * One ring, one number, three buttons. The ring fills as the phase is spent rather than
 * draining, because a session is something you build rather than something you lose — and
 * it is drawn in ink, not in the progress ramp: the ramp means "how close is this habit to
 * its goal", and lending it to a clock would make that sentence untrue (CLAUDE.md).
 */
export function FocusTimer({ onSettings }: { onSettings: () => void }) {
  const t = useFocusTimer();
  const tx = useI18n();
  const inCycle = roundInCycle(t.rounds, t.interval);
  const topic = useAppStore((s) => s.data.topics.find((x) => x.id === s.data.activeTopic));

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7 flex flex-col"
      aria-label={tx.t('timer.label')}
    >
      <Segmented
        label={tx.t('timer.phase')}
        value={t.phase}
        onChange={(v: PomodoroPhase) => t.choose(v)}
        options={[
          { value: 'focus', label: tx.t('phase.focus') },
          { value: 'short', label: tx.t('phase.short') },
          { value: 'long', label: tx.t('phase.long') },
        ]}
      />

      <div className="flex-1 grid place-items-center py-8">
        <div className="relative w-[220px] h-[220px]">
          <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden="true">
            <circle
              cx="50"
              cy="50"
              r={R}
              fill="none"
              strokeWidth="4"
              className="stroke-surface-sunken"
            />
            {/* Butt caps, not round ones.
                A round cap hangs half a stroke width past each end of the arc. In the
                first minute the arc is shorter than the stroke is wide, so the cap was
                most of what you saw: a thick upright mark already past twelve o'clock,
                which then appeared to slow down as the real arc caught up with it. Square
                ends start exactly at twelve and grow from nothing.

                Keyed on the phase so finishing one does not animate the full ring
                unwinding backwards on its way to empty. */}
            <circle
              key={t.phase}
              cx="50"
              cy="50"
              r={R}
              fill="none"
              strokeWidth="4"
              className="stroke-ink"
              style={{
                strokeDasharray: C,
                strokeDashoffset: C * (1 - t.progress),
                // Linear, and only as long as one tick: the ring should creep, not ease
                // into every second.
                transition: 'stroke-dashoffset 1000ms linear',
              }}
            />
          </svg>

          <div className="absolute inset-0 grid place-content-center text-center">
            <span className="figure text-num-2xl text-ink" role="timer" aria-live="off">
              {t.label}
            </span>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={t.phase}
                className="font-ui text-label uppercase text-ink-3 mt-1"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={snappy}
              >
                {tx.t(`phase.${t.phase}`)}
              </motion.span>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* What the minutes are going to. Focus time always counts toward the day; with a
          topic chosen below, it counts toward that topic as well. */}
      <p className="-mt-3 mb-4 text-center text-meta text-ink-3 truncate">
        {topic ? (
          <>
            {tx.t('timer.onPrefix')} <span className="text-ink">{topic.name}</span> ·{' '}
            {topic.subject}
          </>
        ) : (
          tx.t('timer.noTopic')
        )}
      </p>

      {/* Where this session sits in the cycle, so the long break is visible before it
          arrives rather than surprising you. Ink and hairline, never the ramp — the ramp
          means "how close is this habit to its goal" and nothing else. */}
      <div
        className="flex justify-center gap-1.5 mb-5"
        aria-label={tx.t('timer.cycle', { n: inCycle, total: t.interval })}
      >
        {Array.from({ length: t.interval }, (_, i) => (
          <motion.span
            key={i}
            className={`w-1.5 h-1.5 rounded-full ${i < inCycle ? 'bg-ink' : 'bg-hairline-strong'}`}
            animate={{ scale: i === inCycle - 1 ? 1.5 : 1 }}
            transition={snappy}
          />
        ))}
      </div>

      <div className="flex items-center justify-center gap-2">
        <Button
          variant="primary"
          size="lg"
          icon={t.running ? 'pause' : 'play_arrow'}
          className="min-w-[116px]"
          onClick={t.running ? t.pause : t.start}
        >
          {t.running
            ? tx.t('timer.pause')
            : t.status === 'paused'
              ? tx.t('timer.resume')
              : tx.t('timer.start')}
        </Button>
        <Button size="lg" icon="restart_alt" onClick={t.reset} disabled={t.status === 'idle'}>
          {tx.t('timer.reset')}
        </Button>
        <Button variant="ghost" size="lg" icon="skip_next" onClick={t.skip}>
          {tx.t('timer.skip')}
        </Button>
      </div>

      <button
        type="button"
        onClick={onSettings}
        className="pressable mx-auto mt-4 inline-flex items-center gap-1.5 h-8 rounded px-2.5 font-ui text-meta text-ink-3 hover:text-ink hover:bg-action-soft"
      >
        <Icon name="tune" className="text-[15px]" />
        {tx.t('timer.settings')}
      </button>
    </section>
  );
}
