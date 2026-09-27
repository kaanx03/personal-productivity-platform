import { useState } from 'react';
import { Select } from '../../components/ui/Select';
import { TrendChart } from '../../components/ui/TrendChart';
import { pkey, shortDate } from '../../domain/dates';
import { num } from '../../domain/format';
import {
  MUSCLE_LABEL,
  kgLabel,
  paddedBounds,
  progressOf,
  sessionsOf,
  setLabel,
  expandSets,
  signedKg,
} from '../../domain/gym';
import type { Exercise, LiftMap } from '../../domain/types';

/**
 * Is it going up: one lift at a time, picked from the menu.
 *
 * The line is the heaviest weight moved in each session — the number a lifter remembers.
 * Beside it: the best ever, the change since the first session, and the estimated one-rep
 * max, for comparing a set of eight with a set of three. Changes are signed, never
 * coloured.
 */
export function Progress({ lifts, exercises }: { lifts: LiftMap; exercises: Exercise[] }) {
  const trained = exercises
    .map((e) => ({ exercise: e, sessions: sessionsOf(lifts, e.id) }))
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
          Log a set and its progress starts here — every session, the heaviest weight, and how far
          it has come.
        </p>
      </section>
    );
  }

  const { exercise, sessions } = current;
  const p = progressOf(sessions);
  const recent = [...sessions].reverse().slice(0, 5);

  return (
    <section className="rounded-md bg-surface shadow-card p-6 md:p-7" aria-label="Progress">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-sans text-title-md text-ink">Progress</h2>
        <div className="w-full sm:w-[280px]">
          <Select
            label="Exercise"
            value={exercise.id}
            onChange={setPicked}
            options={trained.map((b) => ({
              value: b.exercise.id,
              label: b.exercise.name,
              group: MUSCLE_LABEL[b.exercise.muscle],
            }))}
          />
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 md:grid-cols-4 gap-3">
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
          note={p.e1rmChange !== undefined ? `${signedKg(p.e1rmChange)} since first` : undefined}
        />
      </div>

      <div className="mt-6">
        <TrendChart
          points={sessions.map((s) => ({ t: s.date.getTime(), v: s.topKg }))}
          bounds={paddedBounds(sessions.map((s) => s.topKg))}
          format={(v) => `${num(Math.round(v * 4) / 4)} kg`}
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
        <ul>
          {recent.map((s) => (
            <li
              key={s.key}
              className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2 border-b border-hairline last:border-0"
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
