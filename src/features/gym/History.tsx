import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Icon } from '../../components/ui/Icon';
import { dkey, longDate, today as todayFn } from '../../domain/dates';
import { num, plural } from '../../domain/format';
import { byExercise, expandSets, matchProgram, setLabel, workoutDays } from '../../domain/gym';
import type { Exercise, LiftMap, Program } from '../../domain/types';
import { smooth } from '../../lib/motion';

const SHOWN = 8;

/** The last workouts, newest first. Press one to see every set of it. */
export function History({
  lifts,
  programs,
  exercises,
}: {
  lifts: LiftMap;
  programs: Program[];
  exercises: Exercise[];
}) {
  const days = workoutDays(lifts, SHOWN);
  const names = new Map(exercises.map((e) => [e.id, e.name]));
  const todayKey = dkey(todayFn());
  const [open, setOpen] = useState<string | null>(null);

  return (
    <section className="rounded-md bg-surface shadow-card p-6 md:p-7" aria-label="Workout history">
      <h2 className="font-sans text-title-md text-ink">History</h2>
      {days.length ? (
        <ul className="mt-3">
          {days.map((d) => {
            const program = matchProgram(programs, d.exerciseIds);
            const expanded = open === d.key;
            return (
              <li key={d.key} className="border-b border-hairline last:border-0">
                <button
                  type="button"
                  onClick={() => setOpen(expanded ? null : d.key)}
                  aria-expanded={expanded}
                  className="pressable w-full flex items-center gap-3 py-3 text-left rounded"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-body-sm text-ink">
                      {d.key === todayKey ? 'Today' : longDate(d.date)}
                      {program ? <span className="text-ink-3"> · {program.name}</span> : null}
                    </span>
                    <span className="block text-meta text-ink-3">
                      {d.exerciseIds.length} exercise{d.exerciseIds.length === 1 ? '' : 's'} ·{' '}
                      {plural(d.sets, 'set')} · {num(d.volume)} kg
                    </span>
                  </span>
                  <motion.span
                    animate={{ rotate: expanded ? 180 : 0 }}
                    transition={smooth}
                    className="text-ink-3"
                  >
                    <Icon name="keyboard_arrow_down" className="text-[18px]" />
                  </motion.span>
                </button>
                <AnimatePresence initial={false}>
                  {expanded ? (
                    <motion.ul
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={smooth}
                      className="pb-3 space-y-1.5"
                    >
                      {byExercise(d.entries).map((g) => (
                        <li key={g.exerciseId} className="flex gap-3 text-meta">
                          <span className="w-40 shrink-0 truncate text-ink-2">
                            {names.get(g.exerciseId) ?? 'Removed exercise'}
                          </span>
                          <span className="figure text-ink">
                            {expandSets(g.entries)
                              .map((s) => setLabel(s.kg, s.reps))
                              .join(' · ')}
                          </span>
                        </li>
                      ))}
                    </motion.ul>
                  ) : null}
                </AnimatePresence>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-3 text-body-sm text-ink-3">Your workouts will be listed here.</p>
      )}
    </section>
  );
}
