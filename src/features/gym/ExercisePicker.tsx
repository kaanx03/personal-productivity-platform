import {
  memo,
  startTransition,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { motion } from 'motion/react';
import { Button } from '../../components/ui/Button';
import { TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Panel } from '../../components/ui/Panel';
import { MUSCLES, type Exercise, type Muscle } from '../../domain/types';
import { useI18n } from '../../i18n';
import { snappy } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';

/** A muscle to show, or null for all of them. */
type Filter = Muscle | null;

/**
 * Adding exercises to a workout: search, a muscle filter, and a list — the pattern every
 * good lifting app settles on. Tapping a row adds it (a tick appears) and tapping again
 * takes it off, so several can be added without closing the sheet. A name that is not in
 * the library can be created right here, under the muscle currently filtered.
 *
 * The six muscles sit in an even three-by-two grid. There used to be an All chip as well:
 * seven chips wrapped to six and one, and the owner found Core left alone on its row
 * untidy. Now no muscle picked is all of them, and pressing the picked one again clears it.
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
  const [filter, setFilter] = useState<Filter>(null);
  // The list (well over a hundred rows) is built once the sheet has all but arrived, not
  // with it: built on the first frame it was a long stall right as the slide began, and the
  // sheet came in stuttering. The search and the filters are there from the start.
  const [ready, setReady] = useState(false);
  const show = useCallback(() => startTransition(() => setReady(true)), []);
  useEffect(() => {
    const id = setTimeout(show, 260);
    return () => clearTimeout(id);
  }, [show]);
  // One callback for every row, so a memoised row is not rebuilt because the editor
  // handed down a new `onToggle` on its last render.
  const latest = useRef(onToggle);
  useLayoutEffect(() => {
    latest.current = onToggle;
  });
  const toggle = useCallback((id: string) => latest.current(id), []);
  const tx = useI18n();

  const q = query.trim().toLowerCase();
  const shown = exercises.filter(
    (e) => (filter === null || e.muscle === filter) && (!q || e.name.toLowerCase().includes(q)),
  );
  const exact = exercises.some((e) => e.name.toLowerCase() === q);
  const groups = MUSCLES.map((m) => ({
    muscle: m,
    items: shown.filter((e) => e.muscle === m),
  })).filter((g) => g.items.length);

  function create() {
    const muscle: Muscle = filter ?? 'chest';
    const id = addExercise(query, muscle);
    if (id) {
      if (!selected.includes(id)) onToggle(id);
      toast.done(tx.t('picker.addedTo', { name: query.trim(), workout: workoutName }));
    }
    setQuery('');
  }

  return (
    <Panel
      title={tx.t('picker.title', { name: workoutName })}
      onClose={onClose}
      onOpened={show}
      footer={
        <>
          <p className="mr-auto self-center text-meta text-ink-3">
            {tx.t('picker.inWorkout', { n: selected.length })}
          </p>
          <Button variant="primary" onClick={onClose}>
            {tx.t('common.done')}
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
            placeholder={tx.t('picker.search')}
            aria-label={tx.t('picker.search')}
            className="pl-10"
          />
        </div>

        <div role="group" aria-label={tx.t('picker.muscles')} className="grid grid-cols-3 gap-1.5">
          {MUSCLES.map((m) => {
            const on = filter === m;
            return (
              <button
                key={m}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter(on ? null : m)}
                className={`pressable h-9 px-2 rounded font-ui text-button-sm truncate ${
                  on
                    ? 'bg-action text-on-action'
                    : 'bg-surface-sunken text-ink-2 hover:bg-action-soft hover:text-ink'
                }`}
              >
                {tx.t(`muscle.${m}`)}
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
            <span className="text-body-sm text-ink">
              {tx.t('picker.create', { name: query.trim() })}
            </span>
            <span className="ml-auto text-meta text-ink-3">
              {tx.t(`muscle.${filter ?? 'chest'}`)}
            </span>
          </button>
        ) : null}

        {ready ? (
          <motion.div
            className="space-y-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={snappy}
          >
            {groups.map((g) => (
              <div key={g.muscle}>
                <p className="font-ui text-label uppercase text-ink-3 mb-1">
                  {tx.t(`muscle.${g.muscle}`)}
                </p>
                <ul>
                  {g.items.map((e) => (
                    <Row key={e.id} exercise={e} on={selected.includes(e.id)} onToggle={toggle} />
                  ))}
                </ul>
              </div>
            ))}

            {!groups.length && !q ? (
              <p className="text-body-sm text-ink-3">{tx.t('picker.none')}</p>
            ) : null}
          </motion.div>
        ) : null}
      </div>
    </Panel>
  );
}

/**
 * One exercise. Memoised: a tick on one row used to rebuild every row of the list, and so
 * did each letter typed in the search above it.
 */
const Row = memo(function Row({
  exercise,
  on,
  onToggle,
}: {
  exercise: Exercise;
  on: boolean;
  onToggle: (id: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onToggle(exercise.id)}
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
});
