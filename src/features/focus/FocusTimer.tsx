import { useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '../../components/ui/Button';
import { Segmented } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { roundInCycle, type PomodoroPhase } from '../../domain/pomodoro';
import { useI18n } from '../../i18n';
import { snappy } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';
import { BackgroundPanel } from './BackgroundPanel';
import { TimerPanel } from './TimerPanel';
import { useStudyPicture } from './useStudyPicture';
import { useFocusTimer } from './useFocusTimer';

const R = 45;
const C = 2 * Math.PI * R;

/**
 * Over the page's picture the card is a pane of it, as light as the glass cards beside it
 * but shaped to the timer: heavier at the top (the phases) and the foot (the buttons), and
 * a soft pool behind the clock. The owner liked this one as it was, and the other cards
 * were made as clear as it.
 */
const PANE = [
  'radial-gradient(closest-side at 50% 46%, rgba(10,10,9,0.3), rgba(10,10,9,0) 100%)',
  'linear-gradient(180deg, rgba(10,10,9,0.4) 0%, rgba(10,10,9,0.28) 26%, rgba(10,10,9,0.28) 60%, rgba(10,10,9,0.52) 100%)',
].join(', ');
const LIFT = '[text-shadow:0_1px_3px_rgba(8,9,12,0.55)]';

/**
 * The focus timer.
 *
 * One ring, one number, three buttons. The ring fills as the phase is spent rather than
 * draining, because a session is something you build rather than something you lose — and
 * it is drawn in ink, not in the progress ramp: the ramp means "how close is this habit to
 * its goal", and lending it to a clock would make that sentence untrue (CLAUDE.md).
 *
 * The Study page may have a picture behind it (the owner's request, October 2026), chosen
 * from Background here and nowhere else. Then the page is glass (`StudyPage`), and this card
 * with it; its controls are the ones made for a picture, white words on it in either theme,
 * as on the heroes.
 */
export function FocusTimer() {
  const t = useFocusTimer();
  const tx = useI18n();
  const inCycle = roundInCycle(t.rounds, t.interval);
  const topic = useAppStore((s) => s.data.topics.find((x) => x.id === s.data.activeTopic));
  const photo = useStudyPicture() !== undefined;
  // The page's two sheets: the timer's settings and the picture behind the page.
  const [sheet, setSheet] = useState<'timer' | 'background' | null>(null);

  return (
    <section
      className={`relative rounded-md bg-surface shadow-card p-6 md:p-7 flex flex-col ${
        photo ? 'on-dark' : ''
      }`}
      style={photo ? { background: PANE } : undefined}
      aria-label={tx.t('timer.label')}
    >
      <Segmented
        label={tx.t('timer.phase')}
        value={t.phase}
        onChange={(v: PomodoroPhase) => t.choose(v)}
        onPhoto={photo}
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
              className={photo ? 'stroke-white/25' : 'stroke-surface-sunken'}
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
              className={photo ? 'stroke-white' : 'stroke-ink'}
              style={{
                strokeDasharray: C,
                strokeDashoffset: C * (1 - t.progress),
                // Linear, and only as long as one tick: the ring should creep, not ease
                // into every second.
                transition: 'stroke-dashoffset 1000ms linear',
              }}
            />
          </svg>

          <div
            className={`absolute inset-0 grid place-content-center text-center ${photo ? LIFT : ''}`}
          >
            <span
              className={`figure text-num-2xl ${photo ? 'text-white' : 'text-ink'}`}
              role="timer"
              aria-live="off"
            >
              {t.label}
            </span>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={t.phase}
                className={`font-ui text-label uppercase mt-1 ${photo ? 'text-white/85' : 'text-ink-3'}`}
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
      <p
        className={`-mt-3 mb-4 text-center text-meta truncate ${
          photo ? `text-white/85 ${LIFT}` : 'text-ink-3'
        }`}
      >
        {topic ? (
          <>
            {tx.t('timer.onPrefix')}{' '}
            <span className={photo ? 'text-white' : 'text-ink'}>{topic.name}</span> ·{' '}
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
            className={`w-1.5 h-1.5 rounded-full ${
              photo
                ? i < inCycle
                  ? 'bg-white'
                  : 'bg-white/35'
                : i < inCycle
                  ? 'bg-ink'
                  : 'bg-hairline-strong'
            }`}
            animate={{ scale: i === inCycle - 1 ? 1.5 : 1 }}
            transition={snappy}
          />
        ))}
      </div>

      <div className="flex items-center justify-center gap-2">
        <Button
          variant={photo ? 'onPhotoSolid' : 'primary'}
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
        <Button
          variant={photo ? 'onPhoto' : 'secondary'}
          size="lg"
          icon="restart_alt"
          onClick={t.reset}
          disabled={t.status === 'idle'}
        >
          {tx.t('timer.reset')}
        </Button>
        <Button variant={photo ? 'onPhoto' : 'ghost'} size="lg" icon="skip_next" onClick={t.skip}>
          {tx.t('timer.skip')}
        </Button>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-1">
        <Quiet photo={photo} icon="tune" onClick={() => setSheet('timer')}>
          {tx.t('timer.settings')}
        </Quiet>
        <Quiet photo={photo} icon="wallpaper" onClick={() => setSheet('background')}>
          {tx.t('study.background')}
        </Quiet>
      </div>

      <AnimatePresence mode="wait">
        {sheet === 'timer' ? (
          <TimerPanel key="timer" onClose={() => setSheet(null)} />
        ) : sheet === 'background' ? (
          <BackgroundPanel key="bg" onClose={() => setSheet(null)} />
        ) : null}
      </AnimatePresence>
    </section>
  );
}

/** A small way into something about the timer, under its buttons. */
function Quiet({
  photo,
  icon,
  onClick,
  children,
}: {
  photo: boolean;
  icon: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`pressable inline-flex items-center gap-1.5 h-8 rounded px-2.5 font-ui text-meta ${
        photo
          ? `text-white/90 hover:text-white hover:bg-white/15 ${LIFT}`
          : 'text-ink-3 hover:text-ink hover:bg-action-soft'
      }`}
    >
      <Icon name={icon} className="text-[15px]" />
      {children}
    </button>
  );
}
