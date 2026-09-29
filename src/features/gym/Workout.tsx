import { forwardRef, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { AutoHeight } from '../../components/ui/AutoHeight';
import { Button, ConfirmButton } from '../../components/ui/Button';
import { TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { dkey, pkey, today as todayFn } from '../../domain/dates';
import {
  WORKOUT_TEMPLATES,
  kgFigure,
  lastDone,
  lastWorkout,
  nextProgram,
  workoutSets,
  workoutVolume,
  workoutsOn,
} from '../../domain/gym';
import type { Exercise, LiftMap, Program, Workout } from '../../domain/types';
import { smooth, snappy, stagger } from '../../lib/motion';
import { useI18n } from '../../i18n';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';
import { WorkoutEditor } from './WorkoutEditor';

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
  const tx = useI18n();

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7"
      aria-label={tx.t('workout.todayAria')}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-sans text-title-md text-ink">{tx.t('common.today')}</h2>
          <p className="text-meta text-ink-3 mt-1">
            {today.length
              ? `${tx.tn('count.workout', today.length)} · ${tx.tn('count.set', sets)} · ${tx.num(volume)} kg`
              : last
                ? tx.t('workout.nothingLast', {
                    name: last.name,
                    date: tx.shortDate(pkey(last.date).getTime()),
                  })
                : tx.t('workout.nothing')}
          </p>
        </div>
        <Button variant="primary" icon="add" onClick={onAdd}>
          {tx.t('workout.add')}
        </Button>
      </div>

      {/* Deleting the last workout folds the list away while the empty state opens in its
          place, so the card closes up instead of cutting to the smaller one. */}
      <AnimatePresence initial={false}>
        {today.length ? (
          <Fold key="list" className="pt-5">
            <AnimatePresence initial={false}>
              {today.map((w, i) => (
                <SavedWorkout key={w.id} workout={w} byId={byId} first={i === 0} />
              ))}
            </AnimatePresence>
          </Fold>
        ) : (
          <Fold key="empty" className="pt-5">
            <button
              type="button"
              onClick={onAdd}
              className="pressable w-full py-10 flex flex-col items-center justify-center gap-1.5 rounded-md border border-dashed border-hairline-strong text-ink-2 hover:text-ink hover:bg-surface-hover"
            >
              <Icon name="add" className="text-[22px]" />
              <span className="font-ui text-button">{tx.t('workout.add')}</span>
              <span className="text-meta text-ink-3">{tx.t('workout.addHint')}</span>
            </button>
          </Fold>
        )}
      </AnimatePresence>
    </section>
  );
}

/**
 * Opens from nothing and folds back to nothing: height and opacity together, the way a
 * removed set row goes. It clips only while it moves — at rest a focus halo at its edge
 * must not be cut off.
 */
function Fold({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <motion.div
      initial={{ height: 0, opacity: 0, overflow: 'hidden' }}
      animate={{ height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } }}
      exit={{ height: 0, opacity: 0, overflow: 'hidden' }}
      transition={{ opacity: snappy, height: smooth }}
    >
      <div className={className}>{children}</div>
    </motion.div>
  );
}

/** A saved workout as it was done: every exercise and every set, to read — not to edit. */
function SavedWorkout({
  workout,
  byId,
  first,
}: {
  workout: Workout;
  byId: Map<string, Exercise>;
  first: boolean;
}) {
  const editWorkout = useAppStore((s) => s.editWorkout);
  const removeWorkout = useAppStore((s) => s.removeWorkout);
  const tx = useI18n();

  return (
    <Fold>
      {/* The rule above a workout belongs to it, so a deleted one takes its own rule with
          it — and when the first one goes, the next one folds its rule away as it moves up. */}
      <AnimatePresence initial={false}>
        {first ? null : (
          <Fold key="rule" className="py-5">
            <div className="border-t border-hairline" />
          </Fold>
        )}
      </AnimatePresence>
      <article>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-sans text-title-lg text-ink truncate">{workout.name}</h3>
            <p className="text-meta text-ink-3 mt-1">
              {tx.tn('count.exercise', workout.exercises.length)} ·{' '}
              {tx.tn('count.set', workoutSets(workout))} · {tx.num(workoutVolume(workout))} kg
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <Button icon="edit" onClick={() => editWorkout(workout.id)}>
              {tx.t('common.edit')}
            </Button>
            <ConfirmButton
              icon="delete"
              label={tx.t('workout.deleteNamed', { name: workout.name })}
              onConfirm={() => {
                removeWorkout(workout.id);
                toast(tx.t('app.habitDeleted', { name: workout.name }), 'neutral', 'delete');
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
                  <p className="text-title-sm text-ink truncate">
                    {ex?.name ?? tx.t('workout.removedExercise')}
                  </p>
                  <p className="shrink-0 font-ui text-meta text-ink-3">
                    {ex ? tx.t(`muscle.${ex.muscle}`) : ''}
                  </p>
                </div>
                {/* Three sets tall, like the editor's table; a fourth scrolls inside. */}
                <ol
                  className="mt-2.5 space-y-1 h-[68px] overflow-y-auto overscroll-contain"
                  aria-label={tx.t('workout.sets', { name: ex?.name ?? tx.t('workout.exercise') })}
                >
                  {e.sets.map((s, i) => (
                    <li key={i} className="grid grid-cols-[24px_88px_1fr] items-center gap-2">
                      <span className="grid place-items-center w-5 h-5 rounded-full bg-surface font-ui text-label text-ink-3 figure">
                        {i + 1}
                      </span>
                      <span className="figure text-num-sm text-ink">
                        {s.kg > 0 ? `${kgFigure(s.kg)} kg` : tx.t('workout.bodyweight')}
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
    </Fold>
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
  const tx = useI18n();
  const [name, setName] = useState('');
  const names = new Map(exercises.map((e) => [e.id, e.name]));
  const saved = new Set(programs.map((p) => p.name.toLowerCase()));
  const templates = WORKOUT_TEMPLATES.filter((t) => !saved.has(t.name.toLowerCase()));
  const next = nextProgram(programs, workouts);
  const opened = useRef(false);
  useEffect(() => {
    opened.current = true;
  }, []);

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
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7"
      aria-label={tx.t('chooser.aria')}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="font-sans text-title-md text-ink">{tx.t('chooser.title')}</h2>
          <p className="text-body-sm text-ink-3 mt-1 max-w-[60ch]">{tx.t('chooser.body')}</p>
        </div>
        <Button variant="ghost" onClick={onDone}>
          {tx.t('common.cancel')}
        </Button>
      </div>

      {/* A deleted plan pops out and the rest slide into its place; the box follows the new
          height, so a row that empties closes up instead of the card snapping shorter. A
          deleted plan named after a template puts that template back, and the templates
          make room for it the same way. */}
      <AutoHeight>
        <AnimatePresence mode="popLayout" initial={false}>
          {programs.length ? (
            <motion.div
              key="saved"
              className="pt-6"
              exit={{ opacity: 0, transition: { duration: 0.2 } }}
            >
              <p className="font-ui text-label uppercase text-ink-3">{tx.t('chooser.saved')}</p>
              <div className="relative mt-2 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                <AnimatePresence mode="popLayout">
                  {programs.map((p, i) => (
                    <SavedPlan
                      key={p.id}
                      plan={p}
                      index={i}
                      upNext={next?.id === p.id}
                      done={lastDone(programs, workouts, p.id)}
                      preview={preview(p.exerciseIds)}
                      onStart={() => start(p.name, p.exerciseIds, p.id)}
                    />
                  ))}
                </AnimatePresence>
              </div>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {templates.length ? (
          <motion.div layout="position" transition={smooth} className="pt-6">
            <p className="font-ui text-label uppercase text-ink-3">
              {programs.length ? tx.t('chooser.templates') : tx.t('chooser.fromTemplate')}
            </p>
            <div className="mt-2 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
              {/* Motion moves the wrapper, never the button: `.pressable` puts a CSS
                  transition on transform, and a layout slide written through it was eased
                  twice — each template jumped to its new place, swung back toward the old
                  one and sprang forward again. */}
              {templates.map((t, i) => (
                <motion.div
                  key={t.name}
                  layout="position"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  // Opening, they cascade in. One put back later waits a moment for the
                  // others to make room, rather than rising under the one still leaving its
                  // place. Making room never waits.
                  transition={{
                    ...(opened.current
                      ? { ...smooth, delay: 0.12 }
                      : stagger(programs.length + i, 0.04)),
                    layout: smooth,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => start(t.name, t.exerciseIds)}
                    className="pressable w-full h-full text-left rounded-md border border-hairline-strong hover:bg-surface-hover p-3.5"
                  >
                    <span className="block text-title-sm text-ink">{t.name}</span>
                    <span className="block mt-1 text-meta text-ink-3">
                      {tx.tn('count.exercise', t.exerciseIds.length)}
                    </span>
                  </button>
                </motion.div>
              ))}
            </div>
          </motion.div>
        ) : null}

        <motion.form
          layout="position"
          transition={smooth}
          className="pt-6 flex flex-wrap items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            startNamed();
          }}
        >
          <TextInput
            value={name}
            maxLength={32}
            placeholder={tx.t('chooser.namePh')}
            aria-label={tx.t('chooser.nameAria')}
            onChange={(e) => setName(e.target.value)}
            className="w-full sm:w-[320px]"
          />
          <Button type="submit" variant="primary" icon="arrow_forward" disabled={!name.trim()}>
            {tx.t('chooser.start')}
          </Button>
        </motion.form>
      </AutoHeight>
    </section>
  );
}

/**
 * A saved plan: press to start it, or delete it. Forwards its ref for `popLayout`, and
 * leaves above the plans sliding into its place — under them it was covered before it had
 * visibly gone.
 */
const SavedPlan = forwardRef<
  HTMLDivElement,
  {
    plan: Program;
    index: number;
    upNext: boolean;
    /** When a workout from this plan was last done, if ever. */
    done?: string;
    preview: string;
    onStart: () => void;
  }
>(function SavedPlan({ plan, index, upNext, done, preview, onStart }, ref) {
  const removeProgram = useAppStore((s) => s.removeProgram);
  const present = useIsPresent();
  const tx = useI18n();

  return (
    <motion.div
      ref={ref}
      layout="position"
      className={`relative ${present ? '' : 'z-10'}`}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
      transition={{ ...stagger(index, 0.04), layout: smooth }}
    >
      <button
        type="button"
        onClick={onStart}
        className="pressable w-full h-full text-left rounded-md bg-surface-sunken hover:bg-surface-sunken-hover p-4 pr-14"
      >
        <span className="flex items-center gap-2 min-w-0">
          <span className="text-title-md text-ink truncate">{plan.name}</span>
          {upNext ? (
            <span className="shrink-0 rounded-sm bg-action px-1.5 py-0.5 font-ui text-label uppercase text-on-action">
              {tx.t('plan.upNext')}
            </span>
          ) : null}
        </span>
        <span className="block mt-1 text-meta text-ink-3">
          {tx.tn('count.exercise', plan.exerciseIds.length)} ·{' '}
          {done
            ? tx.t('plan.lastDone', { date: tx.shortDate(pkey(done).getTime()) })
            : tx.t('plan.notDone')}
        </span>
        <span className="block mt-2 text-meta text-ink-2 line-clamp-2">
          {preview || tx.t('plan.noExercises')}
        </span>
      </button>
      <div className="absolute top-2.5 right-2.5">
        <ConfirmButton
          icon="delete"
          label={tx.t('workout.deleteNamed', { name: plan.name })}
          confirm={tx.t('common.delete')}
          size="sm"
          onConfirm={() => {
            removeProgram(plan.id);
            toast(tx.t('plan.deleted', { name: plan.name }), 'neutral', 'delete');
          }}
        />
      </div>
    </motion.div>
  );
});
