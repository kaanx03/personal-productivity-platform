import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button, ConfirmButton } from '../../components/ui/Button';
import { TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { dkey, pkey, shortDate, today as todayFn } from '../../domain/dates';
import { num, plural } from '../../domain/format';
import {
  MUSCLE_LABEL,
  WORKOUT_TEMPLATES,
  lastDone,
  lastWorkout,
  nextProgram,
  workoutSets,
  workoutVolume,
  workoutsOn,
} from '../../domain/gym';
import type { Exercise, LiftMap, Program, Workout } from '../../domain/types';
import { smooth, stagger } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';
import { WorkoutEditor } from './WorkoutEditor';

/** Plates go to the quarter kilo, so two decimals — `num` would show 50.25 as 50.3. */
const kgFigure = (v: number): string => v.toLocaleString('en-US', { maximumFractionDigits: 2 });

/**
 * Today's training, in one card, in one of three states.
 *
 * A workout is entered and then saved. "Add workout" asks which one — a saved plan, a
 * template, or a new name — and opens it with that plan's exercises listed and no sets.
 * While it is open the card is the editor (`WorkoutEditor`); once saved it is shown as it
 * was done, read-only, with Edit to change it. Only saved workouts count toward progress.
 *
 * The three states cross-fade — the old one lifts away, the new one rises in — rather
 * than cutting from one to the next.
 */
export function WorkoutCard({
  workouts,
  programs,
  exercises,
  lifts,
}: {
  workouts: Workout[];
  programs: Program[];
  exercises: Exercise[];
  lifts: LiftMap;
}) {
  const draft = useAppStore((s) => s.data.workoutDraft);
  const [choosing, setChoosing] = useState(false);

  const state = draft ? 'editor' : choosing ? 'chooser' : 'today';

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={state}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8, transition: { duration: 0.14 } }}
        transition={smooth}
      >
        {draft ? (
          <WorkoutEditor draft={draft} exercises={exercises} lifts={lifts} />
        ) : choosing ? (
          <Chooser
            programs={programs}
            workouts={workouts}
            exercises={exercises}
            onDone={() => setChoosing(false)}
          />
        ) : (
          <Today workouts={workouts} exercises={exercises} onAdd={() => setChoosing(true)} />
        )}
      </motion.div>
    </AnimatePresence>
  );
}

function Today({
  workouts,
  exercises,
  onAdd,
}: {
  workouts: Workout[];
  exercises: Exercise[];
  onAdd: () => void;
}) {
  const key = dkey(todayFn());
  const today = workoutsOn(workouts, key);
  const last = lastWorkout(workouts, key);
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const sets = today.reduce((n, w) => n + workoutSets(w), 0);
  const volume = today.reduce((n, w) => n + workoutVolume(w), 0);

  return (
    <section className="rounded-md bg-surface shadow-card p-6 md:p-7" aria-label="Today's workout">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-sans text-title-md text-ink">Today</h2>
          <p className="text-meta text-ink-3 mt-1">
            {today.length
              ? `${plural(today.length, 'workout')} · ${plural(sets, 'set')} · ${num(volume)} kg`
              : last
                ? `Nothing logged yet. Last: ${last.name}, ${shortDate(pkey(last.date).getTime())}.`
                : 'Nothing logged yet.'}
          </p>
        </div>
        <Button variant="primary" icon="add" onClick={onAdd}>
          Add workout
        </Button>
      </div>

      {today.length ? (
        <div className="mt-5 divide-y divide-hairline">
          {today.map((w) => (
            <SavedWorkout key={w.id} workout={w} byId={byId} />
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={onAdd}
          className="pressable mt-5 w-full py-10 flex flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-hairline-strong text-ink-2 hover:text-ink hover:bg-surface-hover"
        >
          <Icon name="add" className="text-[22px]" />
          <span className="font-ui text-button">Add workout</span>
          <span className="text-meta text-ink-3">
            Pick one and its exercises are ready for today&rsquo;s sets.
          </span>
        </button>
      )}
    </section>
  );
}

/** A saved workout as it was done: every exercise and every set, to read — not to edit. */
function SavedWorkout({ workout, byId }: { workout: Workout; byId: Map<string, Exercise> }) {
  const editWorkout = useAppStore((s) => s.editWorkout);
  const removeWorkout = useAppStore((s) => s.removeWorkout);

  return (
    <article className="py-5 first:pt-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-sans text-title-lg text-ink truncate">{workout.name}</h3>
          <p className="text-meta text-ink-3 mt-1">
            {plural(workout.exercises.length, 'exercise')} · {plural(workoutSets(workout), 'set')} ·{' '}
            {num(workoutVolume(workout))} kg
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <Button icon="edit" onClick={() => editWorkout(workout.id)}>
            Edit
          </Button>
          <ConfirmButton
            icon="delete"
            label={`Delete ${workout.name}`}
            confirm="Yes, delete"
            onConfirm={() => {
              removeWorkout(workout.id);
              toast(`${workout.name} deleted.`, 'neutral', 'delete');
            }}
          />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {workout.exercises.map((e, i) => {
          const ex = byId.get(e.exerciseId);
          return (
            <motion.div
              key={e.exerciseId}
              className="rounded-md bg-surface-sunken/60 px-4 py-3.5 min-w-0"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={stagger(i, 0.04)}
            >
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-title-sm text-ink truncate">{ex?.name ?? 'Removed exercise'}</p>
                <p className="shrink-0 font-ui text-meta text-ink-3">
                  {ex ? MUSCLE_LABEL[ex.muscle] : ''}
                </p>
              </div>
              {/* Three sets tall, like the editor's table; a fourth scrolls inside. */}
              <ol
                className="mt-2.5 space-y-1 h-[68px] overflow-y-auto overscroll-contain"
                aria-label={`${ex?.name ?? 'Exercise'} sets`}
              >
                {e.sets.map((s, i) => (
                  <li key={i} className="grid grid-cols-[24px_88px_1fr] items-center gap-2">
                    <span className="grid place-items-center w-5 h-5 rounded-full bg-surface font-ui text-label text-ink-3 figure">
                      {i + 1}
                    </span>
                    <span className="figure text-num-sm text-ink">
                      {s.kg > 0 ? `${kgFigure(s.kg)} kg` : 'Bodyweight'}
                    </span>
                    <span className="figure text-num-sm text-ink-2">× {s.reps}</span>
                  </li>
                ))}
              </ol>
            </motion.div>
          );
        })}
      </div>
    </article>
  );
}

/**
 * Which workout: a saved plan loads its exercises; a template is a plan to start from; a
 * new name starts empty. Typing the name of a saved plan or a template opens that one.
 */
function Chooser({
  programs,
  workouts,
  exercises,
  onDone,
}: {
  programs: Program[];
  workouts: Workout[];
  exercises: Exercise[];
  onDone: () => void;
}) {
  const startWorkout = useAppStore((s) => s.startWorkout);
  const removeProgram = useAppStore((s) => s.removeProgram);
  const [name, setName] = useState('');
  const names = new Map(exercises.map((e) => [e.id, e.name]));
  const saved = new Set(programs.map((p) => p.name.toLowerCase()));
  const templates = WORKOUT_TEMPLATES.filter((t) => !saved.has(t.name.toLowerCase()));
  const next = nextProgram(programs, workouts);

  function start(title: string, exerciseIds: string[], programId: string | null = null) {
    startWorkout(title, exerciseIds, programId);
    onDone();
  }

  function startNamed() {
    const typed = name.trim();
    if (!typed) return;
    const lower = typed.toLowerCase();
    const plan = programs.find((p) => p.name.toLowerCase() === lower);
    const template = WORKOUT_TEMPLATES.find((t) => t.name.toLowerCase() === lower);
    if (plan) start(plan.name, plan.exerciseIds, plan.id);
    else start(typed, template?.exerciseIds ?? []);
  }

  const preview = (ids: string[]) =>
    ids
      .map((id) => names.get(id))
      .filter(Boolean)
      .join(', ');

  return (
    <section className="rounded-md bg-surface shadow-card p-6 md:p-7" aria-label="New workout">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-sans text-title-md text-ink">Which workout?</h2>
          <p className="text-body-sm text-ink-3 mt-1 max-w-[60ch]">
            A saved workout opens with its exercises listed, ready for today&rsquo;s sets.
          </p>
        </div>
        <Button variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </div>

      {programs.length ? (
        <div className="mt-6">
          <p className="font-ui text-label uppercase text-ink-3">Saved</p>
          <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {programs.map((p, i) => {
              const done = lastDone(programs, workouts, p.id);
              return (
                <motion.div
                  key={p.id}
                  className="relative"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={stagger(i, 0.04)}
                >
                  <button
                    type="button"
                    onClick={() => start(p.name, p.exerciseIds, p.id)}
                    className="pressable w-full h-full text-left rounded-md bg-surface-sunken hover:bg-surface-sunken-hover p-4 pr-14"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="text-title-md text-ink truncate">{p.name}</span>
                      {next?.id === p.id ? (
                        <span className="shrink-0 rounded-sm bg-action px-1.5 py-0.5 font-ui text-label uppercase text-on-action">
                          Up next
                        </span>
                      ) : null}
                    </span>
                    <span className="block mt-1 text-meta text-ink-3">
                      {plural(p.exerciseIds.length, 'exercise')} ·{' '}
                      {done ? `last done ${shortDate(pkey(done).getTime())}` : 'not done yet'}
                    </span>
                    <span className="block mt-2 text-meta text-ink-2 line-clamp-2">
                      {preview(p.exerciseIds) || 'No exercises yet'}
                    </span>
                  </button>
                  <div className="absolute top-2.5 right-2.5">
                    <ConfirmButton
                      icon="delete"
                      label={`Delete ${p.name}`}
                      confirm="Delete"
                      size="sm"
                      onConfirm={() => {
                        removeProgram(p.id);
                        toast(`${p.name} deleted. Its workouts stay.`, 'neutral', 'delete');
                      }}
                    />
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      ) : null}

      {templates.length ? (
        <div className="mt-6">
          <p className="font-ui text-label uppercase text-ink-3">
            {programs.length ? 'Templates' : 'Start from a template'}
          </p>
          <div className="mt-2 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {templates.map((t, i) => (
              <motion.button
                key={t.name}
                type="button"
                onClick={() => start(t.name, t.exerciseIds)}
                className="pressable text-left rounded-md border border-hairline-strong hover:bg-surface-hover p-3.5"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={stagger(programs.length + i, 0.04)}
              >
                <span className="block text-title-sm text-ink">{t.name}</span>
                <span className="block mt-1 text-meta text-ink-3">
                  {plural(t.exerciseIds.length, 'exercise')}
                </span>
              </motion.button>
            ))}
          </div>
        </div>
      ) : null}

      <form
        className="mt-6 flex flex-wrap items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          startNamed();
        }}
      >
        <TextInput
          value={name}
          maxLength={32}
          placeholder="Or name a new one, e.g. Arms"
          aria-label="Workout name"
          onChange={(e) => setName(e.target.value)}
          className="w-full sm:w-[320px]"
        />
        <Button type="submit" variant="primary" icon="arrow_forward" disabled={!name.trim()}>
          Start
        </Button>
      </form>
    </section>
  );
}
