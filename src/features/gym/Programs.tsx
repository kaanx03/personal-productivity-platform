import { motion } from 'motion/react';
import { Button, IconButton } from '../../components/ui/Button';
import { dkey, pkey, today as todayFn } from '../../domain/dates';
import { programLastDone } from '../../domain/gym';
import type { Exercise, LiftMap, Program } from '../../domain/types';
import { stagger } from '../../lib/motion';

/** "today", "yesterday", "4 days ago" — how long since a program was done. */
function ago(key: string | undefined): string {
  if (!key) return 'not done yet';
  const days = Math.round((todayFn().getTime() - pkey(key).getTime()) / 86_400_000);
  if (days <= 0) return 'done today';
  if (days === 1) return 'done yesterday';
  return `done ${days} days ago`;
}

/**
 * Your programs. Pressing one makes it today's workout; the pencil edits it. Each says
 * when it was last done, which is usually all you need to know which one is next.
 */
export function Programs({
  programs,
  exercises,
  lifts,
  activeId,
  onPick,
  onEdit,
}: {
  programs: Program[];
  exercises: Exercise[];
  lifts: LiftMap;
  activeId: string;
  onPick: (id: string) => void;
  onEdit: (id: string | null) => void;
}) {
  const names = new Map(exercises.map((e) => [e.id, e.name]));
  const todayKey = dkey(todayFn());

  return (
    <section className="rounded-lg bg-surface shadow-card p-6 flex flex-col" aria-label="Programs">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-sans text-title-md text-ink">Programs</h2>
        <Button size="sm" variant="primary" icon="add" onClick={() => onEdit(null)}>
          New
        </Button>
      </div>

      {programs.length ? (
        <ul className="mt-4 space-y-1.5">
          {programs.map((p, i) => {
            const last = programLastDone(programs, lifts, p.id);
            const on = p.id === activeId;
            return (
              <motion.li
                key={p.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={stagger(i)}
                className={`group flex items-center gap-2 rounded-md pr-1.5 ${
                  on ? 'bg-surface-sunken' : 'hover:bg-surface-hover'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPick(p.id)}
                  aria-pressed={on}
                  className="pressable min-w-0 flex-1 text-left px-3.5 py-3 rounded-md"
                >
                  <span className="flex items-baseline gap-2">
                    <span className="text-title-sm text-ink">{p.name}</span>
                    <span className="text-meta text-ink-3">
                      {last === todayKey ? 'done today' : ago(last)}
                    </span>
                  </span>
                  <span className="block mt-1 text-meta text-ink-3 truncate">
                    {p.exerciseIds.length
                      ? p.exerciseIds.map((id) => names.get(id) ?? '—').join(' · ')
                      : 'No exercises yet'}
                  </span>
                </button>
                <IconButton
                  icon="edit"
                  label={`Edit ${p.name}`}
                  size="sm"
                  onClick={() => onEdit(p.id)}
                />
              </motion.li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-4 text-body-sm text-ink-3">
          A program is a named list of exercises — Push, Pull, Legs. Make one and it becomes a
          one-press workout.
        </p>
      )}
    </section>
  );
}
