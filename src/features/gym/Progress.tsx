import { useState } from 'react';
import { TrendChart } from '../../components/ui/TrendChart';
import { pkey, shortDate } from '../../domain/dates';
import { num, plural } from '../../domain/format';
import {
  MUSCLE_LABEL,
  expandSets,
  kgLabel,
  paddedBounds,
  progressOf,
  sessionsOf,
  setLabel,
  signedKg,
} from '../../domain/gym';
import type { Exercise, LiftMap } from '../../domain/types';

/**
 * What you lift, and whether it is going up — across the whole width.
 *
 * On the left, every lift you have saved a set of, most recent first, each with its
 * heaviest weight now and the change since the first session. Pick one and the right
 * side charts it: the heaviest weight moved in each session (the number a lifter
 * remembers), the best ever, and the estimated one-rep max for comparing a set of eight
 * with a set of three. Read from saved workouts only. Changes are signed, never coloured.
 */
export function Progress({ lifts, exercises }: { lifts: LiftMap; exercises: Exercise[] }) {
  const trained = exercises
    .map((e) => {
      const sessions = sessionsOf(lifts, e.id);
      return { exercise: e, sessions, progress: progressOf(sessions) };
    })
    .filter((b) => b.sessions.length > 0)
    .sort((a, b) =>
      a.sessions[a.sessions.length - 1].key < b.sessions[b.sessions.length - 1].key ? 1 : -1,
    );
  const [picked, setPicked] = useState<string | null>(null);
  const current = trained.find((b) => b.exercise.id === picked) ?? trained[0];

  if (!current) {
    return (
      <section className="rounded-md bg-surface shadow-card p-6 md:p-7" aria-label="Progress">
        <h2 className="font-sans text-title-md text-ink">Progress</h2>
        <p className="mt-3 text-body-sm text-ink-3">
          Save a workout and its lifts show up here — every session, the heaviest weight, and how
          far it has come.
        </p>
      </section>
    );
  }

  const { exercise, sessions, progress: p } = current;
  const recent = [...sessions].reverse().slice(0, 6);

  return (
    <section className="rounded-md bg-surface shadow-card p-6 md:p-7" aria-label="Progress">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-sans text-title-md text-ink">Progress</h2>
        <p className="text-meta text-ink-3">{plural(trained.length, 'lift')} trained</p>
      </div>

      <div className="mt-5 grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-5 lg:gap-7 items-start">
        <ul
          className="max-h-[260px] lg:max-h-[640px] overflow-y-auto -mx-1 px-1 space-y-1"
          aria-label="Lifts"
        >
          {trained.map((b) => {
            const on = b.exercise.id === exercise.id;
            const latest = b.progress.latest!;
            return (
              <li key={b.exercise.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked(b.exercise.id)}
                  className={`pressable w-full flex items-center gap-3 px-3 py-2.5 rounded text-left ${
                    on ? 'bg-action text-on-action' : 'hover:bg-surface-sunken'
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-body-sm ${on ? '' : 'text-ink'}`}>
                      {b.exercise.name}
                    </span>
                    <span
                      className={`block font-ui text-meta ${on ? 'text-on-action/75' : 'text-ink-3'}`}
                    >
                      {MUSCLE_LABEL[b.exercise.muscle]}
                    </span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className={`block figure text-num-sm ${on ? '' : 'text-ink'}`}>
                      {kgLabel(latest.topKg)}
                    </span>
                    <span
                      className={`block font-ui text-meta ${on ? 'text-on-action/75' : 'text-ink-3'}`}
                    >
                      {b.progress.change !== undefined ? signedKg(b.progress.change) : '1 session'}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 className="font-sans text-title-lg text-ink">{exercise.name}</h3>
            <p className="text-meta text-ink-3">
              {MUSCLE_LABEL[exercise.muscle]} · {plural(p.sessions, 'session')}
            </p>
          </div>

          <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat
              label="Heaviest now"
              value={kgLabel(p.latest!.topKg)}
              note={shortDate(p.latest!.date.getTime())}
            />
            <Stat
              label="Best ever"
              value={kgLabel(p.best!.kg)}
              note={shortDate(pkey(p.best!.key).getTime())}
            />
            <Stat
              label="Since first"
              value={p.change !== undefined ? signedKg(p.change) : '—'}
              note={p.sessions > 1 ? `over ${p.sessions} sessions` : 'after one session'}
            />
            <Stat
              label="Est. 1 rep max"
              value={p.latest!.bestE1rm ? kgLabel(p.latest!.bestE1rm) : '—'}
              note={
                p.e1rmChange !== undefined ? `${signedKg(p.e1rmChange)} since first` : undefined
              }
            />
          </div>

          <div className="mt-6">
            <TrendChart
              points={sessions.map((s) => ({ t: s.date.getTime(), v: s.topKg }))}
              bounds={paddedBounds(sessions.map((s) => s.topKg))}
              format={(v) => `${num(Math.round(v * 4) / 4)} kg`}
              height={280}
              empty="No sessions yet."
            />
            {sessions.length === 1 ? (
              <p className="mt-2 text-meta text-ink-3">
                One session so far — the line starts with the next.
              </p>
            ) : null}
          </div>

          <div className="mt-6 pt-4 border-t border-hairline">
            <p className="font-ui text-label uppercase text-ink-3 mb-1">Recent sessions</p>
            <ul className="grid grid-cols-1 xl:grid-cols-2 gap-x-8">
              {recent.map((s) => (
                <li
                  key={s.key}
                  className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2 border-b border-hairline"
                >
                  <span className="w-14 shrink-0 font-ui text-meta text-ink-3">
                    {shortDate(s.date.getTime())}
                  </span>
                  <span className="min-w-0 flex-1 figure text-num-sm text-ink">
                    {expandSets(s.entries)
                      .map((x) => setLabel(x.kg, x.reps))
                      .join(' · ')}
                  </span>
                  <span className="figure text-num-sm text-ink-3">{num(s.volume)} kg</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-md bg-surface-sunken px-3.5 py-3 min-w-0">
      <p className="font-ui text-label uppercase text-ink-3">{label}</p>
      <p className="figure text-num-lg text-ink mt-1 truncate">{value}</p>
      {note ? <p className="font-ui text-meta text-ink-3 truncate">{note}</p> : null}
    </div>
  );
}
