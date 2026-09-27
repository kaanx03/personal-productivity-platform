import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { Select } from '../../components/ui/Select';
import { Stepper } from '../../components/ui/Stepper';
import { dkey, today as todayFn } from '../../domain/dates';
import { LIFT_LIMITS, MUSCLE_LABEL, entryLabel, lastEntry, liftsOn } from '../../domain/gym';
import type { Exercise, LiftEntry, Program } from '../../domain/types';
import { smooth, snappy } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';

export const FREE = '__free';

/** Plates go to the quarter kilo, so two decimals — `num` would show 50.25 as 50.3. */
const kgFigure = (v: number): string => v.toLocaleString('en-US', { maximumFractionDigits: 2 });

/**
 * Today's session: pick the program, then log each lift as `sets × reps @ kg`.
 *
 * Every row opens on what was done last time — beating last time is the game — so on a
 * normal day logging is one press of "Log". Several lines for one lift are fine: a top
 * set and back-off sets are two lines. Exercises outside the program can be added for the
 * day without changing the program.
 */
export function Session({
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
  const key = dkey(todayFn());
  const today = liftsOn(lifts, key);
  const byId = new Map(exercises.map((e) => [e.id, e]));

  const program = programs.find((p) => p.id === programId);
  const planned = program ? program.exerciseIds : [];
  // Anything logged today that is not in the program still shows, after it.
  const loggedElsewhere = [...new Set(today.map((l) => l.exerciseId))].filter(
    (id) => !planned.includes(id),
  );
  const rows = [...new Set([...planned, ...loggedElsewhere, ...extra])].filter((id) =>
    byId.has(id),
  );
  const addable = exercises
    .filter((e) => !rows.includes(e.id))
    .map((e) => ({ value: e.id, label: e.name, group: MUSCLE_LABEL[e.muscle] }))
    .sort((a, b) => a.group.localeCompare(b.group) || a.label.localeCompare(b.label));

  return (
    <section aria-label="Today's session">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h2 className="font-compressed text-poster-md uppercase text-ink">Today&apos;s session</h2>
        <Button variant="secondary" icon="add" onClick={() => onEditProgram(null)}>
          New program
        </Button>
      </div>

      {/* The programs, as tabs. The surface slides between them — one thing moving. */}
      <div className="mt-5 flex flex-wrap items-center gap-1.5">
        {[
          ...programs.map((p) => ({ id: p.id, name: p.name })),
          { id: FREE, name: 'Free session' },
        ].map((p) => {
          const on = p.id === programId;
          return (
            <div key={p.id} className="relative">
              <button
                type="button"
                onClick={() => onProgram(p.id)}
                aria-pressed={on}
                className={`pressable relative h-10 px-4 rounded font-sans text-title-sm ${
                  on ? 'text-on-action' : 'text-ink-3 hover:text-ink'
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
            </div>
          );
        })}
        {program ? (
          <Button
            size="sm"
            variant="ghost"
            icon="edit"
            className="ml-1"
            onClick={() => onEditProgram(program.id)}
          >
            Edit {program.name}
          </Button>
        ) : null}
      </div>

      <div className="mt-5 space-y-3">
        <AnimatePresence initial={false} mode="popLayout">
          {rows.map((id) => (
            <motion.div
              key={id}
              layout
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98 }}
              transition={smooth}
            >
              <LiftRow exercise={byId.get(id)!} today={today.filter((l) => l.exerciseId === id)} />
            </motion.div>
          ))}
        </AnimatePresence>
        {rows.length === 0 ? (
          <p className="rounded-md bg-surface px-6 py-8 text-center text-body text-ink-3">
            {programs.length
              ? 'Nothing planned. Add an exercise below, or pick a program.'
              : 'No programs yet. Make one — Push, Pull, Legs — or add a single exercise below.'}
          </p>
        ) : null}
      </div>

      <div className="mt-4 max-w-[420px]">
        <Select
          label="Add an exercise to today"
          icon="add"
          value=""
          options={[{ value: '', label: 'Add an exercise to today…' }, ...addable]}
          onChange={(id) => {
            if (id) setExtra((x) => [...x, id]);
          }}
        />
      </div>
    </section>
  );
}

function LiftRow({ exercise, today }: { exercise: Exercise; today: LiftEntry[] }) {
  const lifts = useAppStore((s) => s.data.lifts);
  const addLift = useAppStore((s) => s.addLift);
  const removeLift = useAppStore((s) => s.removeLift);
  const last = lastEntry(lifts, exercise.id);
  const [sets, setSets] = useState(last?.sets ?? 3);
  const [reps, setReps] = useState(last?.reps ?? 8);
  const [kg, setKg] = useState(last?.kg ?? 20);

  function log(next = { sets, reps, kg }) {
    addLift(exercise.id, next.sets, next.reps, next.kg);
    toast.done(
      `${exercise.name}: ${next.sets} × ${next.reps} @ ${next.kg ? `${next.kg} kg` : 'BW'}`,
    );
  }

  return (
    <div className="rounded-md bg-surface shadow-card p-4 md:p-5">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="min-w-[180px] flex-1">
          <p className="font-sans text-title-md text-ink">{exercise.name}</p>
          <p className="mt-1.5 font-ui text-meta text-ink-3">
            {MUSCLE_LABEL[exercise.muscle]}
            {last ? (
              <>
                {' '}
                · last <span className="text-ink-2">{entryLabel(last)}</span>
              </>
            ) : (
              ' · first time'
            )}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2 w-full sm:w-auto sm:min-w-[468px]">
          <MiniStepper
            label="Sets"
            value={sets}
            step={1}
            limits={LIFT_LIMITS.sets}
            onChange={setSets}
            onSubmit={(v) => log({ sets: v, reps, kg })}
          />
          <MiniStepper
            label="Reps"
            value={reps}
            step={1}
            limits={LIFT_LIMITS.reps}
            onChange={setReps}
            onSubmit={(v) => log({ sets, reps: v, kg })}
          />
          <MiniStepper
            label="Kg"
            format={kgFigure}
            value={kg}
            step={2.5}
            limits={LIFT_LIMITS.kg}
            onChange={setKg}
            onSubmit={(v) => log({ sets, reps, kg: v })}
          />
        </div>

        <Button variant="primary" icon="add" className="w-full sm:w-auto" onClick={() => log()}>
          Log
        </Button>
      </div>

      {today.length ? (
        <ul className="mt-3 pt-3 border-t border-hairline flex flex-wrap gap-1.5">
          <AnimatePresence initial={false} mode="popLayout">
            {today.map((l) => (
              <motion.li
                key={l.id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={snappy}
                className="group inline-flex items-center gap-1 h-8 pl-3 pr-1 rounded bg-surface-sunken"
              >
                <Icon name="check" className="text-[14px] text-ink-3" />
                <span className="figure text-num-sm text-ink">{entryLabel(l)}</span>
                <button
                  type="button"
                  onClick={() => removeLift(l.id)}
                  aria-label={`Remove ${entryLabel(l)}`}
                  className="pressable grid place-items-center w-6 h-6 rounded text-ink-4 hover:text-ink hover:bg-action-soft"
                >
                  <Icon name="close" className="text-[14px]" />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : null}
    </div>
  );
}

function MiniStepper({
  label,
  value,
  step,
  limits,
  onChange,
  onSubmit,
  format,
}: {
  label: string;
  value: number;
  step: number;
  limits: { min: number; max: number };
  onChange: (v: number) => void;
  onSubmit: (v: number) => void;
  format?: (v: number) => string;
}) {
  return (
    <div className="min-w-0">
      <p className="font-ui text-label uppercase text-ink-4 mb-1 text-center">{label}</p>
      <Stepper
        label={label}
        value={value}
        step={step}
        min={limits.min}
        max={limits.max}
        onChange={onChange}
        onSubmit={onSubmit}
        format={format}
      />
    </div>
  );
}
