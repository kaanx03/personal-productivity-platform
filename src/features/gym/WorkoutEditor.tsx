import { forwardRef, useContext, useEffect, useRef, useState } from 'react';
import { AnimatePresence, PresenceContext, motion, useIsPresent } from 'motion/react';
import { AutoHeight } from '../../components/ui/AutoHeight';
import { Button, ConfirmButton, IconButton } from '../../components/ui/Button';
import { TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Stepper } from '../../components/ui/Stepper';
import { dkey, pkey, today as todayFn } from '../../domain/dates';
import { digitsFor, numberDraft, numberFrom } from '../../domain/format';
import {
  LIFT_LIMITS,
  BODYWEIGHT,
  kgFigure,
  lastEntry,
  moveItem,
  workoutSets,
  workoutVolume,
} from '../../domain/gym';
import type { DraftSet, Exercise, LiftMap, WorkoutDraft } from '../../domain/types';
import { smooth, snappy } from '../../lib/motion';
import { useI18n } from '../../i18n';
import { toast } from '../../lib/toast';
import { usePhone } from '../../lib/usePhone';
import { useAppStore } from '../../store/useAppStore';
import { ExercisePicker } from './ExercisePicker';

/**
 * The name and its rename form trading places, on the same spring as a delete button
 * arming. They cross rather than taking turns: waiting for the name to leave before the
 * form arrived made the pencil feel slow, and ate the first keystroke typed after it.
 */
const swap = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, transition: { duration: 0.1 } },
  transition: snappy,
};

/**
 * A workout being entered, or a saved one being changed.
 *
 * The draft lives in the store, so it survives a change of page or a closed window, and
 * nothing in it counts until Save. Each exercise is a set table: the sets logged so far,
 * whose figures can be clicked to correct, and the next set below them, filled in from the
 * one before. Save records only the exercises with sets; for a new workout the whole list
 * becomes the saved plan of that name, so the next one loads it.
 */
export function WorkoutEditor({
  draft,
  exercises,
  lifts,
}: {
  draft: WorkoutDraft;
  exercises: Exercise[];
  /** Saved sets, by day — where the next set of an exercise starts from. */
  lifts: LiftMap;
}) {
  const renameDraft = useAppStore((s) => s.renameDraft);
  const setDraftExercises = useAppStore((s) => s.setDraftExercises);
  const saveDraft = useAppStore((s) => s.saveDraft);
  const discardDraft = useAppStore((s) => s.discardDraft);
  // A new workout with nothing in it goes straight to choosing what is in it.
  const [picking, setPicking] = useState(draft.exercises.length === 0);
  const [renaming, setRenaming] = useState(false);
  const tx = useI18n();

  const byId = new Map(exercises.map((e) => [e.id, e]));
  const listed = draft.exercises.filter((e) => byId.has(e.exerciseId));
  const ids = listed.map((e) => e.exerciseId);
  const sets = workoutSets(draft);
  const editing = draft.workoutId !== null;
  const name = draft.name.trim() || tx.t('overview.workout');
  const when =
    draft.date === dkey(todayFn()) ? tx.t('common.today') : tx.longDate(pkey(draft.date));
  // Blocks only animate their position when the list itself changes — a move, an add, a
  // removal. A set logged or removed changes their height, and that must not set every
  // block below sliding (it read as the whole list stretching like a spring).
  const order = ids.join(',');
  // The exercises cascade in when the editor opens; one added later just arrives. An editor
  // that was already open as the page arrived (its card's presence says it was there from
  // the first render) does not cascade at all: it is simply there, as everything on a page
  // that arrives is (on a phone it cascaded at every swipe onto the Gym).
  const opened = useRef(false);
  useEffect(() => {
    opened.current = true;
  }, []);
  const arrivedWithPage = useContext(PresenceContext)?.initial === false;

  function save() {
    const saved = saveDraft();
    if (saved) toast.done(tx.t(editing ? 'editor.updated' : 'editor.saved', { name: saved.name }));
    else if (editing) toast(tx.t('editor.deletedEmpty', { name }), 'neutral', 'delete');
    else toast(tx.t('editor.savedPlan', { name }));
  }

  const saveButton = (
    <Button variant="primary" icon="check" onClick={save} disabled={!ids.length}>
      {editing ? tx.t('editor.saveChanges') : tx.t('editor.saveWorkout')}
    </Button>
  );

  return (
    <section
      className="rounded-md bg-surface shadow-card"
      aria-label={editing ? tx.t('editor.editAria') : tx.t('chooser.aria')}
    >
      <div className="px-6 md:px-7 pt-6 pb-5 flex flex-wrap items-start justify-between gap-4 border-b border-hairline">
        <div className="min-w-0">
          <p className="font-ui text-label uppercase text-ink-3">
            {editing ? tx.t('editor.editing') : tx.t('chooser.aria')} · {when}
          </p>
          {/* The name and its rename form fade one into the other, and the header's height
              follows — it used to cut between them, and everything under it jumped. */}
          <AutoHeight transition={snappy}>
            <AnimatePresence mode="popLayout" initial={false}>
              {renaming ? (
                <motion.div key="rename" {...swap}>
                  <RenameForm
                    name={draft.name}
                    onDone={(next) => {
                      if (next) renameDraft(next);
                      setRenaming(false);
                    }}
                  />
                </motion.div>
              ) : (
                <motion.div key="name" {...swap} className="mt-1 flex items-center gap-1.5 min-w-0">
                  <h2 className="font-display text-display-sm text-ink truncate">{name}</h2>
                  <IconButton
                    icon="edit"
                    label={tx.t('editor.rename')}
                    size="sm"
                    onClick={() => setRenaming(true)}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </AutoHeight>
          <p className="text-meta text-ink-3 mt-1">
            {tx.tn('count.exercise', ids.length)} · {tx.tn('count.set', sets)}
            {sets ? ` · ${tx.num(workoutVolume(draft))} kg` : ''}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {editing || !sets ? (
            <Button variant="ghost" onClick={discardDraft}>
              {tx.t('common.cancel')}
            </Button>
          ) : (
            <ConfirmButton confirm={tx.t('editor.yesDiscard')} onConfirm={discardDraft}>
              {tx.t('editor.discard')}
            </ConfirmButton>
          )}
          {saveButton}
        </div>
      </div>

      {/* A removed block leaves the flow at once (`popLayout`), so the others can slide into
          its place; the box follows the list's height, or the card and the whole page under
          it dropped by a block's height in one frame. `relative`: a popped block is
          positioned against this grid, not the page. */}
      <AutoHeight>
        <div className="relative px-3 md:px-4 pt-4 grid grid-cols-1 xl:grid-cols-2 gap-3 items-start">
          <AnimatePresence mode="popLayout" initial={!arrivedWithPage}>
            {listed.map((e, i) => (
              <ExerciseBlock
                key={e.exerciseId}
                delay={opened.current ? 0 : Math.min(i, 8) * 0.05}
                exercise={byId.get(e.exerciseId)!}
                sets={e.sets}
                seed={lastEntry(lifts, e.exerciseId)}
                order={order}
                onUp={i > 0 ? () => setDraftExercises(moveItem(ids, i, -1)) : undefined}
                onDown={
                  i < ids.length - 1 ? () => setDraftExercises(moveItem(ids, i, 1)) : undefined
                }
                onRemove={() => setDraftExercises(ids.filter((x) => x !== e.exerciseId))}
              />
            ))}
          </AnimatePresence>
        </div>
      </AutoHeight>

      {/* The one way in, and it looks like a button: it used to be a dropdown that read as
          a text field, and nobody found it. */}
      <div className="px-3 md:px-4 pt-3 pb-4">
        <button
          type="button"
          onClick={() => setPicking(true)}
          className="pressable w-full h-14 flex items-center justify-center gap-2 rounded-md border border-dashed border-hairline-strong font-ui text-button text-ink-2 hover:text-ink hover:bg-surface-hover"
        >
          <Icon name="add" className="text-[20px]" />
          {tx.t('editor.addExercise')}
        </button>
      </div>

      <div className="px-6 md:px-7 py-4 border-t border-hairline flex flex-wrap items-center justify-end gap-3">
        {editing ? null : (
          <p className="mr-auto text-meta text-ink-3">{tx.t('editor.keepsList', { name })}</p>
        )}
        {saveButton}
      </div>

      <AnimatePresence>
        {picking ? (
          <ExercisePicker
            key="picker"
            workoutName={name}
            selected={ids}
            onToggle={(id) =>
              setDraftExercises(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])
            }
            onClose={() => setPicking(false)}
          />
        ) : null}
      </AnimatePresence>
    </section>
  );
}

function RenameForm({ name, onDone }: { name: string; onDone: (name: string) => void }) {
  const [value, setValue] = useState(name);
  const tx = useI18n();
  return (
    <form
      className="mt-2 flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onDone(value.trim());
      }}
    >
      <TextInput
        autoFocus
        value={value}
        maxLength={32}
        aria-label={tx.t('chooser.nameAria')}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation();
            onDone('');
          }
        }}
        className="w-[260px]"
      />
      <Button type="submit" size="sm" variant="primary" disabled={!value.trim()}>
        {tx.t('editor.renameButton')}
      </Button>
      <Button size="sm" variant="ghost" onClick={() => onDone('')}>
        {tx.t('common.cancel')}
      </Button>
    </form>
  );
}

type BlockProps = {
  exercise: Exercise;
  sets: DraftSet[];
  /** The last saved set of this exercise, to start the first one from. */
  seed?: { kg: number; reps: number };
  /** The list's order; the block animates its position only when this changes. */
  order: string;
  /** How long to wait before rising in — the cascade when the editor opens. */
  delay: number;
  onUp?: () => void;
  onDown?: () => void;
  onRemove: () => void;
};

/** Set · Kg · Reps · the action. Kg and reps share the width; the controls stay compact. */
const COLS = 'grid grid-cols-[32px_minmax(0,1fr)_minmax(0,1fr)_112px] items-center gap-x-3';

/**
 * On a phone the table fits the card: no column for Log, which goes under the next set's
 * steppers, the width of the block. The table was held at 440px and scrolled sideways
 * inside a card some 300 wide, Log half out of sight (the owner, October 2026).
 */
const PHONE_COLS = 'grid grid-cols-[28px_minmax(0,1fr)_minmax(0,1fr)_28px] items-center gap-x-2';

/**
 * Three sets tall — the usual count — whatever was logged. The table used to grow a row per
 * set, so five sets of one exercise made its card, and the one beside it, keep stretching.
 * A fourth set scrolls inside the box, which follows the newest down.
 */
const SET_ROW = 44;
const SET_BOX = SET_ROW * 3;

/**
 * One exercise: its sets so far and the next set, ready to go.
 * Forwards its ref: the list animates it with `AnimatePresence mode="popLayout"`.
 */
const ExerciseBlock = forwardRef<HTMLDivElement, BlockProps>(function ExerciseBlock(
  { exercise, sets, seed, order, delay, onUp, onDown, onRemove },
  ref,
) {
  const addDraftSet = useAppStore((s) => s.addDraftSet);
  const updateDraftSet = useAppStore((s) => s.updateDraftSet);
  const removeDraftSet = useAppStore((s) => s.removeDraftSet);
  // Leaving, it stays above the blocks sliding into its place — under them, it was covered
  // before it had visibly gone, and a removal read as a cut.
  const present = useIsPresent();
  const tx = useI18n();
  const phone = usePhone();
  const cols = phone ? PHONE_COLS : COLS;

  const start = sets[sets.length - 1] ?? seed;
  const [kg, setKg] = useState(start?.kg ?? 20);
  const [reps, setReps] = useState(start?.reps ?? 8);

  function log(next = { kg, reps }) {
    addDraftSet(exercise.id, next.kg, next.reps);
  }

  const kgStepper = (
    <Stepper
      label={tx.t('block.weight', { name: exercise.name })}
      value={kg}
      step={2.5}
      min={LIFT_LIMITS.kg.min}
      max={LIFT_LIMITS.kg.max}
      decimals={2}
      format={(v) => kgFigure(v)}
      editUnit="kg"
      onChange={setKg}
      onSubmit={(v) => log({ kg: v, reps })}
    />
  );
  const repsStepper = (
    <Stepper
      label={tx.t('block.repsOf', { name: exercise.name })}
      value={reps}
      step={1}
      min={LIFT_LIMITS.reps.min}
      max={LIFT_LIMITS.reps.max}
      onChange={setReps}
      onSubmit={(v) => log({ kg, reps: v })}
    />
  );

  // Follow a new set to the bottom of the box — only on an add; a removal stays put.
  const listRef = useRef<HTMLDivElement>(null);
  const seen = useRef(sets.length);
  useEffect(() => {
    const list = listRef.current;
    if (list && sets.length > seen.current) {
      list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
    }
    seen.current = sets.length;
  }, [sets.length]);

  return (
    <motion.div
      ref={ref}
      // `position`, never a full layout animation: that one animates size by scaling, and
      // the rows inside were stretched with it — the gap under the header in the old card.
      layout="position"
      layoutDependency={order}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.95, transition: { duration: 0.2 } }}
      transition={{ ...smooth, delay }}
      className={`rounded-md bg-surface-sunken/60 px-3 md:px-4 py-4 min-w-0 ${present ? '' : 'z-10'}`}
    >
      <div className="flex items-start justify-between gap-3 px-1">
        <div className="min-w-0">
          <h3 className="font-sans text-title-md text-ink truncate">{exercise.name}</h3>
          <p className="text-meta text-ink-3 mt-0.5">
            {tx.t(`muscle.${exercise.muscle}`)}
            {sets.length ? ` · ${tx.tn('count.set', sets.length)}` : ''}
          </p>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <IconButton
            icon="arrow_upward"
            label={tx.t('block.moveUp')}
            size="sm"
            disabled={!onUp}
            onClick={onUp}
          />
          <IconButton
            icon="arrow_downward"
            label={tx.t('block.moveDown')}
            size="sm"
            disabled={!onDown}
            onClick={onDown}
          />
          {sets.length ? (
            <ConfirmButton
              icon="close"
              label={tx.t('block.removeWithSets', { name: exercise.name })}
              confirm={tx.t('common.remove')}
              size="sm"
              onConfirm={onRemove}
            />
          ) : (
            <IconButton
              icon="close"
              label={tx.t('topics.remove', { name: exercise.name })}
              size="sm"
              onClick={onRemove}
            />
          )}
        </div>
      </div>

      <div className={phone ? 'mt-3' : 'mt-3 overflow-x-auto no-scrollbar'}>
        <div className={phone ? undefined : 'min-w-[440px]'}>
          <div className={`${cols} px-1 pb-1.5 font-ui text-label uppercase text-ink-4`}>
            <span>{tx.t('block.set')}</span>
            <span className="text-center">{tx.t('block.kg')}</span>
            <span className="text-center">{tx.t('block.reps')}</span>
            <span />
          </div>

          {/* The logged sets, in a box three rows tall. A new set slides up into place; a
            removed one folds away and the rows under it close up behind it. Each row keys
            on its own id, so removing set 1 leaves the rest where they are instead of
            re-mounting every row after it. */}
          <div
            ref={listRef}
            className="overflow-y-auto overscroll-contain scroll-inset"
            style={{ height: SET_BOX }}
            aria-label={tx.t('workout.sets', { name: exercise.name })}
          >
            {sets.length ? null : (
              <p className="h-full grid place-items-center text-meta text-ink-4">
                {tx.t('block.noSets')}
              </p>
            )}
            <AnimatePresence initial={false}>
              {sets.map((s, i) => (
                <motion.div
                  key={s.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, height: SET_ROW }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ opacity: snappy, y: smooth, height: smooth }}
                  className="overflow-hidden"
                >
                  <div className={`${cols} h-11 px-1 border-b border-hairline`}>
                    <span className="grid place-items-center w-7 h-7 rounded-full bg-action text-on-action figure text-num-sm">
                      {i + 1}
                    </span>
                    <span className="flex justify-center">
                      <InlineNumber
                        label={tx.t('block.setWeight', { n: i + 1 })}
                        value={s.kg}
                        display={s.kg > 0 ? kgFigure(s.kg) : BODYWEIGHT}
                        unit="kg"
                        field={{ decimals: 2, ...LIFT_LIMITS.kg }}
                        onCommit={(v) => updateDraftSet(exercise.id, s.id, { kg: v })}
                      />
                    </span>
                    <span className="flex justify-center">
                      <InlineNumber
                        label={tx.t('block.setReps', { n: i + 1 })}
                        value={s.reps}
                        display={String(s.reps)}
                        field={{ decimals: 0, ...LIFT_LIMITS.reps }}
                        onCommit={(v) => updateDraftSet(exercise.id, s.id, { reps: v })}
                      />
                    </span>
                    <span className="flex justify-end">
                      <IconButton
                        icon="close"
                        label={tx.t('block.removeSet', { n: i + 1 })}
                        size="sm"
                        onClick={() => removeDraftSet(exercise.id, s.id)}
                      />
                    </span>
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>

          {/* The next set: filled in, one press to log. Enter in either field logs it too.
              On a phone the two steppers share the width, each over its own half, and Log
              is the width of the block under them, naming the set the badge would. */}
          {phone ? (
            <div className="pt-2.5 px-1">
              {/* Apart enough that the kg + and the reps − are not read as one pair. */}
              <div className="grid grid-cols-2 gap-x-5">
                {kgStepper}
                {repsStepper}
              </div>
              <Button variant="primary" icon="check" block className="mt-2.5" onClick={() => log()}>
                {tx.t('block.logNth', { n: sets.length + 1 })}
              </Button>
            </div>
          ) : (
            <div className={`${COLS} pt-2.5 px-1`}>
              <span className="grid place-items-center w-7 h-7 rounded-full border border-hairline-strong text-ink-3 figure text-num-sm">
                {sets.length + 1}
              </span>
              <div className="w-full max-w-[200px] mx-auto">{kgStepper}</div>
              <div className="w-full max-w-[200px] mx-auto">{repsStepper}</div>
              <Button variant="primary" icon="check" onClick={() => log()}>
                {tx.t('block.log')}
              </Button>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
});

/**
 * A logged figure that can be corrected: click it and type, Enter or clicking away keeps
 * the number, Escape leaves it as it was. At rest it is plain text, not a control — a set
 * that has been done should read as done. It takes what the stepper takes: digits, a
 * decimal only where the figure keeps one, and a value held within the field's range.
 */
function InlineNumber({
  label,
  value,
  display,
  unit,
  field,
  onCommit,
}: {
  label: string;
  value: number;
  display: string;
  unit?: string;
  field: { decimals: number; min: number; max: number };
  onCommit: (value: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const tx = useI18n();

  function commit() {
    const next = numberFrom(text, field);
    if (next !== null && next !== value) onCommit(next);
    setEditing(false);
  }

  if (editing) {
    return (
      <span className="flex items-center gap-1.5">
        <input
          autoFocus
          type="text"
          inputMode={field.decimals > 0 ? 'decimal' : 'numeric'}
          autoComplete="off"
          value={text}
          aria-label={label}
          onFocus={(e) => e.target.select()}
          onChange={(e) =>
            setText(numberDraft(e.target.value, field.decimals, digitsFor(field.max)))
          }
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              commit();
            }
            if (e.key === 'Escape') {
              e.stopPropagation();
              setEditing(false);
            }
          }}
          className="figure w-20 h-8 text-center text-num-md rounded border-0 px-1 bg-surface text-ink"
        />
        {unit ? <span className="font-ui text-meta text-ink-4">{unit}</span> : null}
      </span>
    );
  }

  return (
    <button
      type="button"
      title={tx.t('inline.change', { label: label.toLowerCase() })}
      aria-label={tx.t('inline.aria', {
        label,
        value: `${display}${unit && value > 0 ? ` ${unit}` : ''}`,
      })}
      onClick={() => {
        setText(String(value));
        setEditing(true);
      }}
      className="pressable h-8 min-w-[48px] px-2 rounded figure text-num-md text-ink hover:bg-surface-sunken-hover"
    >
      {display}
    </button>
  );
}
