import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Panel } from '../../components/ui/Panel';
import { MUSCLE_LABEL } from '../../domain/gym';
import { MUSCLES, type Exercise, type Muscle } from '../../domain/types';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';

type Filter = Muscle | 'all';

/**
 * Adding exercises to a workout: search, a muscle filter, and a list — the pattern every
 * good lifting app settles on. Tapping a row adds it (a tick appears) and tapping again
 * takes it off, so several can be added without closing the sheet. A name that is not in
 * the library can be created right here, under the muscle currently filtered.
 */
export function ExercisePicker({
  workoutName,
  selected,
  onToggle,
  onClose,
}: {
  workoutName: string;
  selected: string[];
  onToggle: (id: string) => void;
  onClose: () => void;
}) {
  const exercises = useAppStore((s) => s.data.exercises);
  const addExercise = useAppStore((s) => s.addExercise);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const q = query.trim().toLowerCase();
  const shown = exercises.filter(
    (e) => (filter === 'all' || e.muscle === filter) && (!q || e.name.toLowerCase().includes(q)),
  );
  const exact = exercises.some((e) => e.name.toLowerCase() === q);
  const groups = MUSCLES.map((m) => ({
    muscle: m,
    items: shown.filter((e) => e.muscle === m),
  })).filter((g) => g.items.length);

  function create() {
    const muscle: Muscle = filter === 'all' ? 'chest' : filter;
    const id = addExercise(query, muscle);
    if (id) {
      if (!selected.includes(id)) onToggle(id);
      toast.done(`${query.trim()} added to ${workoutName}.`);
    }
    setQuery('');
  }

  return (
    <Panel
      title={`Add to ${workoutName}`}
      onClose={onClose}
      footer={
        <>
          <p className="mr-auto self-center text-meta text-ink-3">
            {selected.length} in this workout
          </p>
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="relative">
          <Icon
            name="search"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-ink-3 pointer-events-none"
          />
          <TextInput
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && q && !exact) {
                e.preventDefault();
                create();
              }
            }}
            placeholder="Search exercises"
            aria-label="Search exercises"
            className="pl-10"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['all', ...MUSCLES] as Filter[]).map((m) => {
            const on = filter === m;
            return (
              <button
                key={m}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(m)}
                className={`pressable h-8 px-3 rounded font-ui text-button-sm ${
                  on
                    ? 'bg-action text-on-action'
                    : 'bg-surface-sunken text-ink-2 hover:bg-action-soft hover:text-ink'
                }`}
              >
                {m === 'all' ? 'All' : MUSCLE_LABEL[m]}
              </button>
            );
          })}
        </div>

        {q && !exact ? (
          <button
            type="button"
            onClick={create}
            className="pressable w-full flex items-center gap-3 h-12 px-3 rounded-md border border-dashed border-hairline-strong text-left hover:bg-surface-hover"
          >
            <Icon name="add" className="text-[18px] text-ink-2" />
            <span className="text-body-sm text-ink">Create &ldquo;{query.trim()}&rdquo;</span>
            <span className="ml-auto text-meta text-ink-3">
              {filter === 'all' ? 'Chest' : MUSCLE_LABEL[filter]}
            </span>
          </button>
        ) : null}

        {groups.map((g) => (
          <div key={g.muscle}>
            <p className="font-ui text-label uppercase text-ink-3 mb-1">{MUSCLE_LABEL[g.muscle]}</p>
            <ul>
              {g.items.map((e) => (
                <Row
                  key={e.id}
                  exercise={e}
                  on={selected.includes(e.id)}
                  onToggle={() => onToggle(e.id)}
                />
              ))}
            </ul>
          </div>
        ))}

        {!groups.length && !q ? (
          <p className="text-body-sm text-ink-3">No exercises for this muscle yet.</p>
        ) : null}
      </div>
    </Panel>
  );
}

function Row({
  exercise,
  on,
  onToggle,
}: {
  exercise: Exercise;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={on}
        className={`pressable w-full flex items-center gap-3 h-11 px-3 rounded text-left ${
          on ? 'bg-surface-sunken' : 'hover:bg-surface-hover'
        }`}
      >
        <span className={`min-w-0 flex-1 truncate text-body-sm ${on ? 'text-ink' : 'text-ink-2'}`}>
          {exercise.name}
        </span>
        <span
          className={`grid place-items-center w-6 h-6 rounded-full ${
            on ? 'bg-action text-on-action' : 'border border-hairline-strong text-ink-3'
          }`}
        >
          <Icon name={on ? 'check' : 'add'} className="text-[15px]" />
        </span>
      </button>
    </li>
  );
}
