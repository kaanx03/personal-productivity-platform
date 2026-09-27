import { forwardRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button, IconButton } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { Select } from '../../components/ui/Select';
import { Stepper } from '../../components/ui/Stepper';
import { dkey, shortDate, today as todayFn } from '../../domain/dates';
import { num } from '../../domain/format';
import {
  LIFT_LIMITS,
  MUSCLE_LABEL,
  expandSets,
  lastEntry,
  liftsOn,
  previousSession,
  setLabel,
  setsOf,
  volumeOf,
} from '../../domain/gym';
import type { Exercise, LiftEntry, Program } from '../../domain/types';
import { smooth, snappy } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';

export const FREE = '__free';

/** Plates go to the quarter kilo, so two decimals — `num` would show 50.25 as 50.3. */
const kgFigure = (v: number): string => v.toLocaleString('en-US', { maximumFractionDigits: 2 });

/**
 * Today's workout, set by set.
 *
 * Pick a program and its exercises are listed; each one is a small table — set, what you
 * did last time, weight, reps — with the next set already filled in from the last one.
 * Logging a set is one press. That is the whole flow: no sessions to start or finish, no
 * timers, nothing to save. Whatever is logged today is today's workout.
 */
export function Workout({
  programs,
  exercises,
  programId,
  onProgram,
  onEditProgram,
}: {
  programs: Program[];
  exercises: Exercise[];
  programId: string;
  onProgram: (id: string) => void;
  onEditProgram: (id: string | null) => void;
}) {
  const lifts = useAppStore((s) => s.data.lifts);
  const [extra, setExtra] = useState<string[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const key = dkey(todayFn());
  const today = liftsOn(lifts, key);
  const byId = new Map(exercises.map((e) => [e.id, e]));

  const program = programs.find((p) => p.id === programId);
  const planned = program ? program.exerciseIds : [];
  const logged = [...new Set(today.map((l) => l.exerciseId))];
  // The program's exercises, then anything else logged or added today. A row with sets
  // logged never disappears; an empty one you added can be taken off again.
  const rows = [...new Set([...planned, ...logged, ...extra])].filter(
    (id) => byId.has(id) && (logged.includes(id) || !removed.includes(id)),
  );
  const addable = exercises
    .filter((e) => !rows.includes(e.id))
    .map((e) => ({ value: e.id, label: e.name, group: MUSCLE_LABEL[e.muscle] }))
    .sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label));

  return (
    <section className="rounded-lg bg-surface shadow-card" aria-label="Today's workout">
      <div className="px-6 md:px-7 pt-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-sans text-title-lg text-ink">Today&apos;s workout</h2>
          <p className="text-meta text-ink-3 mt-1">
            {today.length
              ? `${setsOf(today)} sets · ${num(volumeOf(today))} kg lifted`
              : 'Pick a program, then log each set as you finish it.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[...programs.map((p) => ({ id: p.id, name: p.name })), { id: FREE, name: 'Free' }].map(
            (p) => {
              const on = p.id === programId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onProgram(p.id)}
                  aria-pressed={on}
                  className={`pressable relative h-9 px-3.5 rounded font-ui text-button ${
                    on ? 'text-on-action' : 'text-ink-2 hover:text-ink hover:bg-surface-sunken'
                  }`}
                >
                  {on ? (
                    <motion.span
                      layoutId="program-active"
                      className="absolute inset-0 rounded bg-action"
                      transition={snappy}
                    />
                  ) : null}
                  <span className="relative">{p.name}</span>
                </button>
              );
            },
          )}
          {program ? (
            <IconButton
              icon="edit"
              label={`Edit ${program.name}`}
              size="md"
              onClick={() => onEditProgram(program.id)}
            />
          ) : null}
        </div>
      </div>

      <div className="px-3 md:px-4 pt-4 pb-3 space-y-2">
        <AnimatePresence initial={false} mode="popLayout">
          {rows.map((id) => (
            <ExerciseBlock
              key={id}
              exercise={byId.get(id)!}
              today={today.filter((l) => l.exerciseId === id)}
              dayKey={key}
              onRemove={
                logged.includes(id)
                  ? undefined
                  : () => {
                      setRemoved((r) => [...r, id]);
                      setExtra((x) => x.filter((e) => e !== id));
                    }
              }
            />
          ))}
        </AnimatePresence>

        {rows.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-body text-ink-2">
              {programs.length ? 'Nothing planned here.' : 'No programs yet.'}
            </p>
            <p className="text-meta text-ink-3 mt-1">
              {programs.length
                ? 'Add an exercise below, or pick a program above.'
                : 'Make one — Push, Pull, Legs — or just add an exercise below.'}
            </p>
            {programs.length ? null : (
              <Button
                variant="primary"
                icon="add"
                className="mt-4"
                onClick={() => onEditProgram(null)}
              >
                New program
              </Button>
            )}
          </div>
        ) : null}
      </div>

      <div className="px-6 md:px-7 pb-6 pt-1 max-w-[460px]">
        <Select
          label="Add an exercise"
          icon="add"
          value=""
          options={[{ value: '', label: 'Add an exercise…' }, ...addable]}
          onChange={(id) => {
            if (!id) return;
            setExtra((x) => [...x, id]);
            setRemoved((r) => r.filter((e) => e !== id));
          }}
        />
      </div>
    </section>
  );
}

type BlockProps = {
  exercise: Exercise;
  today: LiftEntry[];
  dayKey: string;
  onRemove?: () => void;
};

/**
 * One exercise: its sets so far, what they were last time, and the next set ready to go.
 * Forwards its ref: the list animates it with `AnimatePresence mode="popLayout"`.
 */
const ExerciseBlock = forwardRef<HTMLDivElement, BlockProps>(function ExerciseBlock(
  { exercise, today, dayKey, onRemove },
  ref,
) {
  const lifts = useAppStore((s) => s.data.lifts);
  const addLift = useAppStore((s) => s.addLift);
  const removeLift = useAppStore((s) => s.removeLift);

  const done = expandSets(today);
  const prev = previousSession(lifts, exercise.id, dayKey);
  const prevSets = prev ? expandSets(prev.entries) : [];
  // The next set starts from the one just logged, else from last time's matching set.
  const seed =
    done[done.length - 1] ?? prevSets[done.length] ?? prevSets[0] ?? lastEntry(lifts, exercise.id);
  const [kg, setKg] = useState(seed?.kg ?? 20);
  const [reps, setReps] = useState(seed?.reps ?? 8);

  function log(next = { kg, reps }) {
    addLift(exercise.id, 1, next.reps, next.kg);
  }

  // Fixed columns, not fractions: a set is read left to right, and kilograms and reps
  // spread across a wide card were a head-turn apart.
  const cols = 'grid grid-cols-[36px_96px_184px_160px_auto] items-center gap-x-4';

  return (
    <motion.div
      ref={ref}
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={smooth}
      className="rounded-md bg-surface-sunken/60 px-3 md:px-4 py-4"
    >
      <div className="flex items-start justify-between gap-3 px-1">
        <div className="min-w-0">
          <h3 className="font-sans text-title-md text-ink">{exercise.name}</h3>
          <p className="text-meta text-ink-3 mt-0.5">
            {MUSCLE_LABEL[exercise.muscle]}
            {prev ? ` · last time ${shortDate(prev.date.getTime())}` : ' · first time'}
          </p>
        </div>
        {onRemove ? (
          <IconButton
            icon="close"
            label={`Take ${exercise.name} off today`}
            size="sm"
            onClick={onRemove}
          />
        ) : null}
      </div>

      <div className="mt-3 overflow-x-auto no-scrollbar">
        <div className="min-w-[600px] max-w-[760px]">
          <div className={`${cols} px-1 pb-1.5 font-ui text-label uppercase text-ink-4`}>
            <span>Set</span>
            <span>Previous</span>
            <span className="text-center">Kg</span>
            <span className="text-center">Reps</span>
            <span />
          </div>

          <AnimatePresence initial={false}>
            {done.map((s, i) => (
              <motion.div
                key={`${s.entryId}-${i}`}
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={snappy}
                className={`${cols} h-11 px-1 rounded border-b border-hairline`}
              >
                <span className="grid place-items-center w-7 h-7 rounded-full bg-action text-on-action figure text-num-sm">
                  {i + 1}
                </span>
                <span className="figure text-num-sm text-ink-3 truncate">
                  {prevSets[i] ? setLabel(prevSets[i].kg, prevSets[i].reps) : '—'}
                </span>
                <span className="figure text-num-md text-ink text-center">
                  {s.kg > 0 ? kgFigure(s.kg) : 'BW'}
                </span>
                <span className="figure text-num-md text-ink text-center">{s.reps}</span>
                <span className="flex items-center justify-end gap-1">
                  <Icon name="check" className="text-[18px] text-ink-2" />
                  <IconButton
                    icon="close"
                    label={`Remove set ${i + 1}`}
                    size="sm"
                    onClick={() => removeLift(s.entryId)}
                  />
                </span>
              </motion.div>
            ))}
          </AnimatePresence>

          {/* The next set: filled in, one press to log. Enter in either field logs too. */}
          <div className={`${cols} pt-2.5 px-1`}>
            <span className="grid place-items-center w-7 h-7 rounded-full border border-hairline-strong text-ink-3 figure text-num-sm">
              {done.length + 1}
            </span>
            <span className="figure text-num-sm text-ink-4 truncate">
              {prevSets[done.length]
                ? setLabel(prevSets[done.length].kg, prevSets[done.length].reps)
                : '—'}
            </span>
            <Stepper
              label={`${exercise.name} weight`}
              value={kg}
              step={2.5}
              min={LIFT_LIMITS.kg.min}
              max={LIFT_LIMITS.kg.max}
              format={kgFigure}
              editUnit="kg"
              onChange={setKg}
              onSubmit={(v) => log({ kg: v, reps })}
            />
            <Stepper
              label={`${exercise.name} reps`}
              value={reps}
              step={1}
              min={LIFT_LIMITS.reps.min}
              max={LIFT_LIMITS.reps.max}
              onChange={setReps}
              onSubmit={(v) => log({ kg, reps: v })}
            />
            <Button variant="primary" icon="check" onClick={() => log()}>
              Log set
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
});
