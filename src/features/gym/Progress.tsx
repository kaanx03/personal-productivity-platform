import { useId, useState } from 'react';
import { motion } from 'motion/react';
import { smoothArea, smoothLine, type Pt } from '../../domain/chart';
import { pkey, shortDate } from '../../domain/dates';
import {
  MUSCLE_LABEL,
  entryLabel,
  kgLabel,
  paddedBounds,
  progressOf,
  sessionsOf,
  signedKg,
  type Session,
} from '../../domain/gym';
import { num } from '../../domain/format';
import type { Exercise, LiftMap } from '../../domain/types';
import { smooth, stagger } from '../../lib/motion';

/**
 * Is it going up: every lift with its first, best and latest, and one of them on a chart.
 *
 * The headline number is the heaviest weight moved in a session, because that is the
 * number a lifter remembers. The estimated one-rep max sits beside it for comparing a set
 * of eight with a set of three. Changes are signed and stated — never coloured.
 */
export function Progress({ lifts, exercises }: { lifts: LiftMap; exercises: Exercise[] }) {
  const board = exercises
    .map((e) => ({ exercise: e, sessions: sessionsOf(lifts, e.id) }))
    .filter((b) => b.sessions.length > 0)
    .sort((a, b) =>
      a.sessions[a.sessions.length - 1].key < b.sessions[b.sessions.length - 1].key ? 1 : -1,
    );
  const [picked, setPicked] = useState<string | null>(null);
  const current = board.find((b) => b.exercise.id === picked) ?? board[0];

  return (
    <section aria-label="Progress">
      <h2 className="font-compressed text-poster-md uppercase text-ink">Progress</h2>

      {board.length ? (
        <div className="mt-5 grid grid-cols-1 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-5">
          <div className="rounded-md bg-surface shadow-card p-2 max-h-[520px] overflow-y-auto no-scrollbar">
            <ul>
              {board.map((b, i) => {
                const p = progressOf(b.sessions);
                const on = b.exercise.id === current?.exercise.id;
                return (
                  <motion.li
                    key={b.exercise.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={stagger(i)}
                  >
                    <button
                      type="button"
                      onClick={() => setPicked(b.exercise.id)}
                      aria-pressed={on}
                      className={`pressable w-full flex items-center gap-4 px-4 py-3 rounded text-left ${
                        on ? 'bg-surface-sunken' : 'hover:bg-surface-hover'
                      }`}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body-sm text-ink">
                          {b.exercise.name}
                        </span>
                        <span className="block font-ui text-meta text-ink-4">
                          {MUSCLE_LABEL[b.exercise.muscle]} · {p.sessions} session
                          {p.sessions === 1 ? '' : 's'}
                        </span>
                      </span>
                      <span className="text-right shrink-0">
                        <span className="block figure text-num-md text-ink">
                          {kgLabel(p.latest!.topKg)}
                        </span>
                        <span className="block font-ui text-meta text-ink-3">
                          {p.change !== undefined ? signedKg(p.change) : 'first'}
                        </span>
                      </span>
                    </button>
                  </motion.li>
                );
              })}
            </ul>
          </div>

          {current ? <LiftDetail exercise={current.exercise} sessions={current.sessions} /> : null}
        </div>
      ) : (
        <p className="mt-5 rounded-md bg-surface px-6 py-8 text-center text-body text-ink-3">
          Log a lift and its history starts here — every session, the heaviest set, and how far it
          has come.
        </p>
      )}
    </section>
  );
}

function LiftDetail({ exercise, sessions }: { exercise: Exercise; sessions: Session[] }) {
  const p = progressOf(sessions);
  const gradientId = useId();
  const first = sessions[0].date.getTime();
  const last = sessions[sessions.length - 1].date.getTime();
  const span = Math.max(1, last - first);
  const bounds = paddedBounds(sessions.map((s) => s.topKg));
  const points: Pt[] = sessions.map((s) => ({
    x: sessions.length === 1 ? 50 : ((s.date.getTime() - first) / span) * 100,
    y: 100 - ((s.topKg - bounds.min) / (bounds.max - bounds.min)) * 100,
  }));
  const recent = [...sessions].reverse().slice(0, 6);

  return (
    <div className="rounded-md bg-surface shadow-card p-6 md:p-7 flex flex-col">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="font-sans text-title-lg text-ink">{exercise.name}</h3>
        <p className="font-ui text-meta text-ink-3">
          since {shortDate(first)} · {p.sessions} session{p.sessions === 1 ? '' : 's'}
        </p>
      </div>

      <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Stat label="Top now" value={kgLabel(p.latest!.topKg)} />
        <Stat
          label="Best"
          value={kgLabel(p.best!.kg)}
          note={shortDate(pkey(p.best!.key).getTime())}
        />
        <Stat label="Since first" value={p.change !== undefined ? signedKg(p.change) : '—'} />
        <Stat
          label="Est. 1RM"
          value={p.latest!.bestE1rm ? kgLabel(p.latest!.bestE1rm) : '—'}
          note={p.e1rmChange !== undefined ? signedKg(p.e1rmChange) : undefined}
        />
      </div>

      <p className="sr-only">
        {sessions.map((s) => `${shortDate(s.date.getTime())}: ${kgLabel(s.topKg)}`).join(', ')}
      </p>

      <div className="mt-6 relative h-48" aria-hidden="true">
        <span className="absolute top-0 left-0 font-ui text-meta text-ink-4">
          {num(Math.round(bounds.max))}
        </span>
        <span className="absolute bottom-0 left-0 font-ui text-meta text-ink-4">
          {num(Math.round(bounds.min))}
        </span>
        <div className="absolute inset-0 left-9">
          {points.length > 1 ? (
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full overflow-visible"
              style={{ willChange: 'transform' }}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" style={{ stopColor: 'rgb(var(--c-ink))' }} stopOpacity="0.2" />
                  <stop offset="100%" style={{ stopColor: 'rgb(var(--c-ink))' }} stopOpacity="0" />
                </linearGradient>
              </defs>
              {/* Keyed on the exercise and the point count: a new session adds a point, and
                  a different lift is a different curve — both re-mount rather than tween. */}
              <motion.path
                key={`a-${exercise.id}-${points.length}`}
                initial={{ opacity: 0, d: smoothArea(points, 100) }}
                animate={{ opacity: 1, d: smoothArea(points, 100) }}
                transition={smooth}
                fill={`url(#${gradientId})`}
              />
              {/* Faded in, not drawn on with `pathLength`: under a non-uniform viewBox and a
                  non-scaling stroke the dash arithmetic breaks and the line came out dashed. */}
              <motion.path
                key={`l-${exercise.id}-${points.length}`}
                initial={{ opacity: 0, d: smoothLine(points) }}
                animate={{ opacity: 1, d: smoothLine(points) }}
                transition={smooth}
                fill="none"
                className="stroke-ink"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          ) : null}
          {points.map((pt, i) => (
            <span
              key={sessions[i].key}
              title={`${shortDate(sessions[i].date.getTime())} · ${kgLabel(sessions[i].topKg)}`}
              className="absolute w-2 h-2 rounded-full bg-ink ring-[3px] ring-surface -translate-x-1/2 translate-y-1/2"
              style={{ left: `${pt.x}%`, bottom: `${100 - pt.y}%` }}
            />
          ))}
        </div>
      </div>

      <div className="mt-6 pt-4 border-t border-hairline">
        <p className="font-ui text-label uppercase text-ink-3 mb-2">Recent sessions</p>
        <ul>
          {recent.map((s) => (
            <li
              key={s.key}
              className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-2 border-b border-hairline last:border-0"
            >
              <span className="w-16 shrink-0 font-ui text-meta text-ink-3">
                {shortDate(s.date.getTime())}
              </span>
              <span className="min-w-0 flex-1 figure text-num-sm text-ink">
                {s.entries.map(entryLabel).join(' · ')}
              </span>
              <span className="figure text-num-sm text-ink-3">{num(s.volume)} kg vol</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded bg-surface-sunken px-3 py-3 min-w-0">
      <p className="font-ui text-label uppercase text-ink-3">{label}</p>
      <p className="figure text-num-lg text-ink mt-1 truncate">{value}</p>
      {note ? <p className="font-ui text-meta text-ink-4 truncate">{note}</p> : null}
    </div>
  );
}
