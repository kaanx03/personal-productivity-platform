import { forwardRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button, ConfirmButton, IconButton } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { TextInput } from '../../components/ui/Field';
import { Stepper } from '../../components/ui/Stepper';
import { dkey, pkey, shortDate, today as todayFn } from '../../domain/dates';
import { num, plural } from '../../domain/format';
import {
  LIFT_LIMITS,
  MUSCLE_LABEL,
  PROGRAM_TEMPLATES,
  expandSets,
  lastEntry,
  liftsOn,
  moveItem,
  previousSession,
  programLastDone,
  setLabel,
  setsOf,
  volumeOf,
  type ProgramTemplate,
} from '../../domain/gym';
import type { Exercise, LiftEntry, Program } from '../../domain/types';
import { smooth, snappy } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';
import { ExercisePicker } from './ExercisePicker';

/** Plates go to the quarter kilo, so two decimals — `num` would show 50.25 as 50.3. */
const kgFigure = (v: number): string => v.toLocaleString('en-US', { maximumFractionDigits: 2 });

/**
 * The program, and today's sets in it.
 *
 * The card *is* the program: its days — Upper, Lower — are the tabs, the chosen day's name
 * is the heading, and its exercises are listed as set tables below. Building it happens
 * here too: "Add day" names a new one, "Add exercise" opens a searchable picker, and an
 * empty program offers ready-made splits. Logging a set is one press, with the next set
 * already filled in. There is no session to start or finish: whatever is logged today is
 * today's workout.
 */
export function Workout({
  programs,
  exercises,
  programId,
  onProgram,
}: {
  programs: Program[];
  exercises: Exercise[];
  programId: string | null;
  onProgram: (id: string) => void;
}) {
  const lifts = useAppStore((s) => s.data.lifts);
  const addProgram = useAppStore((s) => s.addProgram);
  const updateProgram = useAppStore((s) => s.updateProgram);
  const removeProgram = useAppStore((s) => s.removeProgram);
  const [picking, setPicking] = useState(false);
  const [naming, setNaming] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const key = dkey(todayFn());
  const today = liftsOn(lifts, key);
  const byId = new Map(exercises.map((e) => [e.id, e]));

  const program = programs.find((p) => p.id === programId);
  const planned = (program?.exerciseIds ?? []).filter((id) => byId.has(id));
  // Anything logged today outside this day still shows, after it — sets are never hidden.
  const elsewhere = [...new Set(today.map((l) => l.exerciseId))].filter(
    (id) => !planned.includes(id) && byId.has(id),
  );
  const last = program ? programLastDone(programs, lifts, program.id) : undefined;

  function useTemplate(t: ProgramTemplate) {
    const ids = t.days.map((d) => addProgram(d.name, d.exerciseIds));
    onProgram(ids[0]);
    toast.done(`${t.name} is ready.`);
  }

  function setIds(ids: string[]) {
    if (program) updateProgram(program.id, { exerciseIds: ids });
  }

  if (!programs.length) {
    return (
      <EmptyProgram
        onTemplate={useTemplate}
        onCreate={(name) => {
          const id = addProgram(name, []);
          onProgram(id);
          setPicking(true);
        }}
      />
    );
  }

  return (
    <section className="rounded-md bg-surface shadow-card" aria-label="Program">
      {/* The days, as tabs. The surface slides between them — one thing moving. */}
      <div className="px-6 md:px-7 pt-5 flex flex-wrap items-center gap-1.5 border-b border-hairline pb-4">
        <span className="font-ui text-label uppercase text-ink-3 mr-2">Program</span>
        {programs.map((p) => {
          const on = p.id === programId;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                onProgram(p.id);
                setRenaming(false);
              }}
              aria-pressed={on}
              className={`pressable relative h-9 px-4 rounded font-ui text-button ${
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
        })}
        {naming ? (
          <NameInput
            placeholder="Day name, e.g. Upper"
            onDone={(name) => {
              setNaming(false);
              if (!name) return;
              const id = addProgram(name, []);
              onProgram(id);
              setPicking(true);
            }}
          />
        ) : (
          <Button size="sm" variant="ghost" icon="add" onClick={() => setNaming(true)}>
            Add day
          </Button>
        )}
      </div>

      {program ? (
        <div className="px-6 md:px-7 pt-5 flex flex-wrap items-end justify-between gap-3">
          {renaming ? (
            <RenameDay
              program={program}
              onSave={(name) => {
                updateProgram(program.id, { name });
                setRenaming(false);
              }}
              onDelete={() => {
                removeProgram(program.id);
                toast(`${program.name} deleted.`, 'neutral', 'delete');
                setRenaming(false);
              }}
              onCancel={() => setRenaming(false)}
            />
          ) : (
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="font-display text-display-sm text-ink truncate">{program.name}</h2>
                <IconButton
                  icon="edit"
                  label={`Rename ${program.name}`}
                  size="sm"
                  onClick={() => setRenaming(true)}
                />
              </div>
              <p className="text-meta text-ink-3 mt-1">
                {planned.length} exercise{planned.length === 1 ? '' : 's'}
                {today.length
                  ? ` · today ${plural(setsOf(today), 'set')}, ${num(volumeOf(today))} kg`
                  : last
                    ? ` · last done ${shortDate(pkey(last).getTime())}`
                    : ' · not done yet'}
              </p>
            </div>
          )}
        </div>
      ) : null}

      <div className="px-3 md:px-4 pt-4 space-y-2">
        <AnimatePresence initial={false} mode="popLayout">
          {planned.map((id, i) => (
            <ExerciseBlock
              key={id}
              exercise={byId.get(id)!}
              today={today.filter((l) => l.exerciseId === id)}
              dayKey={key}
              onUp={i > 0 ? () => setIds(moveItem(planned, i, -1)) : undefined}
              onDown={i < planned.length - 1 ? () => setIds(moveItem(planned, i, 1)) : undefined}
              onRemove={() => setIds(planned.filter((x) => x !== id))}
            />
          ))}
          {elsewhere.map((id) => (
            <ExerciseBlock
              key={id}
              exercise={byId.get(id)!}
              today={today.filter((l) => l.exerciseId === id)}
              dayKey={key}
            />
          ))}
        </AnimatePresence>
      </div>

      {/* The one way in, and it looks like a button: it used to be a dropdown that read as
          a text field, and nobody found it. */}
      <div className="px-3 md:px-4 pt-2 pb-4">
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="pressable w-full h-14 flex items-center justify-center gap-2 rounded-md border border-dashed border-hairline-strong font-ui text-button text-ink-2 hover:text-ink hover:bg-surface-hover"
        >
          <Icon name="add" className="text-[20px]" />
          Add exercise{program ? ` to ${program.name}` : ''}
        </button>
      </div>

      <AnimatePresence>
        {picking && program ? (
          <ExercisePicker
            key="picker"
            dayName={program.name}
            selected={planned}
            onToggle={(id) =>
              setIds(planned.includes(id) ? planned.filter((x) => x !== id) : [...planned, id])
            }
            onClose={() => setPicking(false)}
          />
        ) : null}
      </AnimatePresence>
    </section>
  );
}

/** A new program, in one press: a ready-made split, or an empty day to fill. */
function EmptyProgram({
  onTemplate,
  onCreate,
}: {
  onTemplate: (t: ProgramTemplate) => void;
  onCreate: (name: string) => void;
}) {
  const [naming, setNaming] = useState(false);
  return (
    <section className="rounded-md bg-surface shadow-card p-6 md:p-7" aria-label="Program">
      <p className="font-ui text-label uppercase text-ink-3">Program</p>
      <h2 className="mt-2 font-display text-display-sm text-ink">Build your program</h2>
      <p className="text-body-sm text-ink-3 mt-1.5 max-w-[56ch]">
        A program is your training days — Upper and Lower, or Push, Pull and Legs. Start from one of
        these and change anything, or begin with an empty day.
      </p>

      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-3">
        {PROGRAM_TEMPLATES.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onTemplate(t)}
            className="pressable text-left rounded-md bg-surface-sunken hover:bg-surface-sunken-hover p-4"
          >
            <span className="block text-title-sm text-ink">{t.name}</span>
            <span className="block mt-1 text-meta text-ink-3">
              {t.days.length} day{t.days.length === 1 ? '' : 's'} ·{' '}
              {t.days.map((d) => d.name).join(', ')}
            </span>
            <span className="mt-3 inline-flex items-center gap-1 font-ui text-button-sm text-ink">
              <Icon name="add" className="text-[15px]" />
              Use this
            </span>
          </button>
        ))}
      </div>

      <div className="mt-4">
        {naming ? (
          <NameInput
            placeholder="Day name, e.g. Upper"
            onDone={(name) => {
              setNaming(false);
              if (name) onCreate(name);
            }}
          />
        ) : (
          <Button variant="ghost" icon="add" onClick={() => setNaming(true)}>
            Start with an empty day
          </Button>
        )}
      </div>
    </section>
  );
}

/** A name, typed in place. Enter keeps it, Escape or an empty field drops it. */
function NameInput({
  placeholder,
  onDone,
}: {
  placeholder: string;
  onDone: (name: string) => void;
}) {
  const [value, setValue] = useState('');
  return (
    <form
      className="flex items-center gap-1.5"
      onSubmit={(e) => {
        e.preventDefault();
        onDone(value.trim());
      }}
    >
      <TextInput
        autoFocus
        value={value}
        maxLength={24}
        placeholder={placeholder}
        aria-label="Day name"
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            onDone('');
          }
        }}
        className="!h-9 w-[200px]"
      />
      <Button size="sm" type="submit" variant="primary" disabled={!value.trim()}>
        Add
      </Button>
      <IconButton icon="close" label="Cancel" size="sm" onClick={() => onDone('')} />
    </form>
  );
}

function RenameDay({
  program,
  onSave,
  onDelete,
  onCancel,
}: {
  program: Program;
  onSave: (name: string) => void;
  onDelete: () => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(program.name);
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim()) onSave(name);
      }}
    >
      <TextInput
        autoFocus
        value={name}
        maxLength={24}
        aria-label="Day name"
        onChange={(e) => setName(e.target.value)}
        className="w-[240px]"
      />
      <Button type="submit" variant="primary" disabled={!name.trim()}>
        Save
      </Button>
      <Button variant="ghost" onClick={onCancel}>
        Cancel
      </Button>
      <ConfirmButton confirm={`Yes, delete ${program.name}`} onConfirm={onDelete}>
        Delete day
      </ConfirmButton>
    </form>
  );
}

type BlockProps = {
  exercise: Exercise;
  today: LiftEntry[];
  dayKey: string;
  /** Present only for the day's own exercises: reorder, or take off the day. */
  onUp?: () => void;
  onDown?: () => void;
  onRemove?: () => void;
};

/**
 * One exercise: its sets so far, what they were last time, and the next set ready to go.
 * Forwards its ref: the list animates it with `AnimatePresence mode="popLayout"`.
 */
const ExerciseBlock = forwardRef<HTMLDivElement, BlockProps>(function ExerciseBlock(
  { exercise, today, dayKey, onUp, onDown, onRemove },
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
          <div className="flex items-center gap-0.5 shrink-0">
            <IconButton
              icon="arrow_upward"
              label="Move up"
              size="sm"
              disabled={!onUp}
              onClick={onUp}
            />
            <IconButton
              icon="arrow_downward"
              label="Move down"
              size="sm"
              disabled={!onDown}
              onClick={onDown}
            />
            <IconButton
              icon="close"
              label={`Take ${exercise.name} off this day`}
              size="sm"
              onClick={onRemove}
            />
          </div>
        ) : (
          <span className="font-ui text-meta text-ink-4 shrink-0">Not in this day</span>
        )}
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
