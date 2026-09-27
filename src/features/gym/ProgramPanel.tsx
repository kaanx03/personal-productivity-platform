import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button, IconButton } from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/Field';
import { Panel } from '../../components/ui/Panel';
import { Select } from '../../components/ui/Select';
import { MUSCLE_LABEL, sessionsOf } from '../../domain/gym';
import { MUSCLES, type Muscle } from '../../domain/types';
import { smooth } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { LIBRARY_BY_ID, useAppStore } from '../../store/useAppStore';

const MUSCLE_OPTIONS = MUSCLES.map((m) => ({ value: m, label: MUSCLE_LABEL[m] }));

/**
 * Making a program: a name, and the exercises in the order they are done.
 *
 * Exercises are picked from the library, grouped by muscle; tapping one adds it to the end
 * and tapping it again takes it out. Your own lifts are added here too, and join the
 * library for every program.
 */
export function ProgramPanel({
  programId,
  onClose,
}: {
  programId: string | null;
  onClose: () => void;
}) {
  const program = useAppStore((s) => s.data.programs.find((p) => p.id === programId));
  const exercises = useAppStore((s) => s.data.exercises);
  const lifts = useAppStore((s) => s.data.lifts);
  const addProgram = useAppStore((s) => s.addProgram);
  const updateProgram = useAppStore((s) => s.updateProgram);
  const removeProgram = useAppStore((s) => s.removeProgram);
  const addExercise = useAppStore((s) => s.addExercise);
  const removeExercise = useAppStore((s) => s.removeExercise);

  const [name, setName] = useState(program?.name ?? '');
  const [picked, setPicked] = useState<string[]>(program?.exerciseIds ?? []);
  const [nameMissing, setNameMissing] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customMuscle, setCustomMuscle] = useState<Muscle>('chest');

  const byId = new Map(exercises.map((e) => [e.id, e]));
  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const move = (i: number, d: -1 | 1) =>
    setPicked((p) => {
      const j = i + d;
      if (j < 0 || j >= p.length) return p;
      const next = [...p];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  function save() {
    if (!name.trim()) {
      setNameMissing(true);
      return;
    }
    if (program) {
      updateProgram(program.id, { name, exerciseIds: picked });
      toast.done(`${name.trim()} saved.`);
    } else {
      addProgram(name, picked);
      toast.done(`${name.trim()} added.`);
    }
    onClose();
  }

  function addCustom() {
    const id = addExercise(customName, customMuscle);
    if (id && !picked.includes(id)) setPicked((p) => [...p, id]);
    setCustomName('');
  }

  return (
    <Panel
      title={program ? 'Edit program' : 'New program'}
      onClose={onClose}
      footer={
        <>
          {program ? (
            <Button
              variant="ghost"
              className="mr-auto text-danger"
              onClick={() => {
                removeProgram(program.id);
                toast(`${program.name} deleted.`, 'neutral', 'delete');
                onClose();
              }}
            >
              Delete
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save}>
            {program ? 'Save' : 'Add program'}
          </Button>
        </>
      }
    >
      <div className="space-y-7">
        <Field label="Name" error={nameMissing ? 'Give it a name.' : undefined}>
          {(id, describedBy) => (
            <TextInput
              id={id}
              aria-describedby={describedBy}
              invalid={nameMissing}
              value={name}
              maxLength={24}
              placeholder="Push, Pull, Legs…"
              onChange={(e) => {
                setName(e.target.value);
                setNameMissing(false);
              }}
            />
          )}
        </Field>

        <div>
          <div className="flex items-baseline justify-between gap-3 mb-2">
            <p className="font-ui text-label uppercase text-ink-3">In order</p>
            <p className="font-ui text-meta text-ink-4">{picked.length} exercises</p>
          </div>
          {picked.length ? (
            <ol className="rounded bg-surface-sunken p-1.5">
              <AnimatePresence initial={false} mode="popLayout">
                {picked.map((id, i) => (
                  <motion.li
                    key={id}
                    layout
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={smooth}
                    className="flex items-center gap-2 h-10 pl-3 pr-1 rounded-sm bg-surface mb-1 last:mb-0"
                  >
                    <span className="figure text-num-sm text-ink-4 w-4">{i + 1}</span>
                    <span className="min-w-0 flex-1 truncate text-body-sm text-ink">
                      {byId.get(id)?.name ?? 'Removed exercise'}
                    </span>
                    <IconButton
                      icon="arrow_upward"
                      label="Move up"
                      size="sm"
                      disabled={i === 0}
                      onClick={() => move(i, -1)}
                    />
                    <IconButton
                      icon="arrow_downward"
                      label="Move down"
                      size="sm"
                      disabled={i === picked.length - 1}
                      onClick={() => move(i, 1)}
                    />
                    <IconButton icon="close" label="Remove" size="sm" onClick={() => toggle(id)} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ol>
          ) : (
            <p className="rounded bg-surface-sunken px-3 py-3 text-meta text-ink-4">
              Pick exercises below.
            </p>
          )}
        </div>

        {MUSCLES.map((m) => {
          const group = exercises.filter((e) => e.muscle === m);
          if (!group.length) return null;
          return (
            <div key={m}>
              <p className="font-ui text-label uppercase text-ink-3 mb-2">{MUSCLE_LABEL[m]}</p>
              <div className="flex flex-wrap gap-1.5">
                {group.map((e) => {
                  const on = picked.includes(e.id);
                  const custom = !LIBRARY_BY_ID.has(e.id);
                  const used = sessionsOf(lifts, e.id).length > 0;
                  return (
                    <span key={e.id} className="inline-flex">
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => toggle(e.id)}
                        className={`pressable h-8 px-3 font-ui text-button-sm ${
                          custom && !used ? 'rounded-l' : 'rounded'
                        } ${
                          on
                            ? 'bg-action text-on-action'
                            : 'bg-surface-sunken text-ink-2 hover:bg-action-soft hover:text-ink'
                        }`}
                      >
                        {e.name}
                      </button>
                      {/* Your own exercises can be deleted until they have history. */}
                      {custom && !used ? (
                        <button
                          type="button"
                          aria-label={`Delete ${e.name}`}
                          onClick={() => {
                            removeExercise(e.id);
                            setPicked((p) => p.filter((x) => x !== e.id));
                          }}
                          className="pressable h-8 px-1.5 rounded-r bg-surface-sunken text-ink-4 hover:text-ink hover:bg-action-soft border-l border-hairline"
                        >
                          ×
                        </button>
                      ) : null}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}

        <div>
          <p className="font-ui text-label uppercase text-ink-3 mb-2">Your own exercise</p>
          <div className="grid grid-cols-[minmax(0,1fr)_140px] gap-2">
            <TextInput
              value={customName}
              maxLength={40}
              placeholder="e.g. Machine chest press"
              aria-label="Exercise name"
              onChange={(e) => setCustomName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (customName.trim()) addCustom();
                }
              }}
            />
            <Select
              label="Muscle"
              value={customMuscle}
              options={MUSCLE_OPTIONS}
              onChange={setCustomMuscle}
            />
            <Button
              icon="add"
              className="col-span-2"
              disabled={!customName.trim()}
              onClick={addCustom}
            >
              Add to library
            </Button>
          </div>
        </div>
      </div>
    </Panel>
  );
}
