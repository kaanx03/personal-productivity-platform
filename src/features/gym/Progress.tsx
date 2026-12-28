import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { TrendChart } from '../../components/ui/TrendChart';
import { pkey } from '../../domain/dates';
import {
  expandSets,
  kgLabel,
  paddedBounds,
  progressOf,
  sessionsOf,
  setLabel,
  signedKg,
  type Progress as LiftProgress,
  type Session,
} from '../../domain/gym';
import { MUSCLES, type Exercise, type LiftMap, type Muscle } from '../../domain/types';
import { useI18n } from '../../i18n';
import { smooth } from '../../lib/motion';
import { usePhone } from '../../lib/usePhone';

type Trained = { exercise: Exercise; sessions: Session[]; progress: LiftProgress };

/**
 * What you lift, and whether it is going up.
 *
 * Pick a muscle, then one of the lifts you have trained for it, and the card charts it:
 * the heaviest weight moved in each session (the number a lifter remembers), the best
 * ever, the change since the first, and the session that moved the most in all. (An
 * estimated one-rep max stood in that last place; the owner had it removed.) On a phone,
 * the best and the change alone, and no list of sessions. Read from saved workouts only.
 * Changes are signed, never coloured.
 *
 * The card is one height whatever the history holds. It used to list every lift down its
 * left side, so each new exercise made the card — and the page — a row taller. The six
 * muscles are a fixed row, a muscle's lifts one strip that scrolls sideways, and the
 * sessions a box that scrolls inside itself.
 */
export function Progress({ lifts, exercises }: { lifts: LiftMap; exercises: Exercise[] }) {
  const trained: Trained[] = exercises
    .map((e) => {
      const sessions = sessionsOf(lifts, e.id);
      return { exercise: e, sessions, progress: progressOf(sessions) };
    })
    .filter((b) => b.sessions.length > 0)
    // Most recently trained first, so the strip opens on what was just done.
    .sort((a, b) =>
      a.sessions[a.sessions.length - 1].key < b.sessions[b.sessions.length - 1].key ? 1 : -1,
    );

  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const region = muscle ?? trained[0]?.exercise.muscle ?? 'chest';
  const inRegion = trained.filter((b) => b.exercise.muscle === region);
  const current = inRegion.find((b) => b.exercise.id === picked) ?? inRegion[0];
  const tx = useI18n();

  if (!trained.length) {
    return (
      <section
        className="rounded-md bg-surface shadow-card p-6 md:p-7"
        aria-label={tx.t('progress.title')}
      >
        <h2 className="font-sans text-title-md text-ink">{tx.t('progress.title')}</h2>
        <p className="mt-3 text-body-sm text-ink-3">{tx.t('progress.empty')}</p>
      </section>
    );
  }

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7"
      aria-label={tx.t('progress.title')}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-sans text-title-md text-ink">{tx.t('progress.title')}</h2>
        <p className="text-meta text-ink-3">
          {tx.t('progress.trained', { lifts: tx.tn('count.lift', trained.length) })}
        </p>
      </div>

      {/* The muscles: always all six, so the row never changes shape. One with nothing
          trained yet is there, and says so, but cannot be picked. */}
      <div
        role="radiogroup"
        aria-label={tx.t('progress.muscle')}
        className="mt-5 grid grid-cols-3 md:grid-cols-6 gap-2"
      >
        {MUSCLES.map((m) => {
          const count = trained.filter((b) => b.exercise.muscle === m).length;
          const on = m === region;
          return (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={!count}
              onClick={() => {
                setMuscle(m);
                setPicked(null);
              }}
              className={`pressable h-14 rounded px-3 text-left flex flex-col justify-center ${
                on ? 'bg-action text-on-action' : 'bg-surface-sunken hover:bg-surface-sunken-hover'
              }`}
            >
              <span className={`font-ui text-button ${on ? '' : 'text-ink'}`}>
                {tx.t(`muscle.${m}`)}
              </span>
              <span className={`font-ui text-meta ${on ? 'text-on-action/75' : 'text-ink-3'}`}>
                {count ? tx.tn('count.lift', count) : tx.t('gym.noneYet')}
              </span>
            </button>
          );
        })}
      </div>

      <LiftStrip items={inRegion} current={current?.exercise.id} onPick={(id) => setPicked(id)} />

      <AnimatePresence mode="wait" initial={false}>
        {current ? (
          <motion.div
            key={current.exercise.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={smooth}
          >
            <Detail item={current} />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}

/**
 * A muscle's lifts, as one row of pills that scrolls sideways — its height never depends
 * on how many there are. A vertical mouse wheel scrolls it too: most mice have no
 * sideways wheel, and a strip only a trackpad can move is a strip half the users cannot.
 */
function LiftStrip({
  items,
  current,
  onPick,
}: {
  items: Trained[];
  current?: string;
  onPick: (id: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const tx = useI18n();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    // Not passive: the page must not scroll while the strip does.
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  return (
    <div
      ref={ref}
      role="radiogroup"
      aria-label={tx.t('progress.lift')}
      className="mt-3 -mx-1 px-1 py-1 flex gap-2 overflow-x-auto no-scrollbar"
    >
      {items.map((b) => {
        const on = b.exercise.id === current;
        return (
          <button
            key={b.exercise.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onPick(b.exercise.id)}
            className={`pressable shrink-0 h-10 px-3.5 rounded-full flex items-center gap-2 whitespace-nowrap ${
              on
                ? 'bg-surface-sunken text-ink shadow-[inset_0_0_0_1.5px_rgb(var(--c-ink))]'
                : 'bg-surface-sunken/60 text-ink-2 hover:bg-surface-sunken'
            }`}
          >
            <span className="text-body-sm">{b.exercise.name}</span>
            <span className="figure text-num-sm text-ink-3">
              {kgLabel(b.progress.latest!.topKg)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Detail({ item }: { item: Trained }) {
  const { exercise, sessions, progress: p } = item;
  const recent = [...sessions].reverse();
  const tx = useI18n();
  const phone = usePhone();

  return (
    <div className="mt-5 pt-5 border-t border-hairline">
      <div className="flex items-baseline justify-between gap-4 min-w-0">
        <h3 className="font-sans text-title-lg text-ink truncate">{exercise.name}</h3>
        <p className="shrink-0 text-meta text-ink-3">{tx.tn('count.session', p.sessions)}</p>
      </div>

      <div className="mt-4 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-5 lg:gap-7">
        <div className="min-w-0">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {phone ? null : (
              <Stat
                label={tx.t('progress.heaviest')}
                value={kgLabel(p.latest!.topKg)}
                note={tx.shortDate(p.latest!.date.getTime())}
              />
            )}
            <Stat
              label={tx.t('progress.best')}
              value={kgLabel(p.best!.kg)}
              note={tx.shortDate(pkey(p.best!.key).getTime())}
            />
            <Stat
              label={tx.t('progress.sinceFirst')}
              value={p.change !== undefined ? signedKg(p.change) : '–'}
              note={
                p.sessions > 1
                  ? tx.t('progress.over', { sessions: tx.tn('count.session', p.sessions) })
                  : tx.t('progress.afterOne')
              }
            />
            {phone ? null : (
              <Stat
                label={tx.t('progress.mostVolume')}
                value={`${tx.num(p.mostVolume!.kg)} kg`}
                note={tx.shortDate(pkey(p.mostVolume!.key).getTime())}
              />
            )}
          </div>

          <div className="mt-5">
            <TrendChart
              points={sessions.map((s) => ({ t: s.date.getTime(), v: s.topKg }))}
              bounds={paddedBounds(sessions.map((s) => s.topKg))}
              format={(v) => `${tx.num(Math.round(v * 4) / 4)} kg`}
              height={240}
              empty={tx.t('progress.noSessions')}
            />
          </div>
        </div>

        {/* Every session, newest first, in a box of its own height. Not on a phone. */}
        <div className={`min-w-0 flex-col ${phone ? 'hidden' : 'flex'}`}>
          <p className="font-ui text-label uppercase text-ink-3">{tx.t('progress.sessions')}</p>
          <ul className="mt-1 h-[240px] lg:h-auto lg:flex-1 lg:min-h-0 lg:basis-0 overflow-y-auto scroll-inset pr-1">
            {recent.map((s) => (
              <li key={s.key} className="py-2.5 border-b border-hairline last:border-0">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-ui text-meta text-ink-2">
                    {tx.shortDate(s.date.getTime())}
                  </span>
                  <span className="figure text-num-sm text-ink-3">{tx.num(s.volume)} kg</span>
                </span>
                <span className="mt-0.5 block figure text-num-sm text-ink">
                  {expandSets(s.entries)
                    .map((x) => setLabel(x.kg, x.reps))
                    .join(' · ')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-md bg-surface-sunken px-3.5 py-3 min-w-0">
      <p className="font-ui text-label uppercase text-ink-3 truncate">{label}</p>
      <p className="figure text-num-lg text-ink mt-1 truncate">{value}</p>
      <p className="font-ui text-meta text-ink-3 truncate">{note}</p>
    </div>
  );
}
