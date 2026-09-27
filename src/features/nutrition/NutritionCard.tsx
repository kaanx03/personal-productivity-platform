import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { Button } from '../../components/ui/Button';
import { TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Stepper } from '../../components/ui/Stepper';
import { dkey, today as todayFn } from '../../domain/dates';
import { num } from '../../domain/format';
import { kcalOn, mealsOn } from '../../domain/nutrition';
import { useDailyPref } from '../../lib/dailyPref';
import { smooth, snappy } from '../../lib/motion';
import { isReduced, useMotionPref } from '../../lib/motionPref';
import { useAppStore } from '../../store/useAppStore';

/** One press of the stepper: the granularity a label on a packet is written in. */
const KCAL_STEP = 10;

/**
 * Calories in.
 *
 * A log, not a habit — so there is no ramp and no colour here. Going over the target is
 * information, not a failure, and the bar says so by simply filling past its own end rather
 * than turning red. The judgement is the user's; the app's job is the arithmetic.
 */
export function NutritionCard() {
  const meals = useAppStore((s) => s.data.meals);
  const addMeal = useAppStore((s) => s.addMeal);
  const removeMeal = useAppStore((s) => s.removeMeal);
  const target = useDailyPref((s) => s.pref.kcalTarget);

  const key = dkey(todayFn());
  const entries = mealsOn(meals, key);
  const total = kcalOn(meals, key);
  const left = target - total;
  const filled = target > 0 ? Math.min(100, (total / target) * 100) : 0;
  const over = total > target;

  const [label, setLabel] = useState('');
  const [kcal, setKcal] = useState(400);

  // The list is newest last and its box never grows, so a new entry lands below the fold
  // once a few are logged. Follow it down — only on an add; a removal stays where it is.
  const motionPref = useMotionPref((s) => s.pref);
  const listRef = useRef<HTMLDivElement>(null);
  const shown = useRef(entries.length);
  useEffect(() => {
    const list = listRef.current;
    if (list && entries.length > shown.current) {
      list.scrollTo({
        top: list.scrollHeight,
        behavior: isReduced(motionPref) ? 'auto' : 'smooth',
      });
    }
    shown.current = entries.length;
  }, [entries.length, motionPref]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    addMeal(label, kcal);
    setLabel('');
  }

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7 flex flex-col"
      aria-label="Calories today"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-sans text-title-md text-ink">Calories</h2>
        <p className="font-ui text-meta text-ink-4">{num(target)} target</p>
      </div>

      <p className="mt-4 flex items-baseline gap-2">
        <span className="figure text-num-xl text-ink">
          <AnimatedNumber value={total} step={KCAL_STEP} format={num} />
        </span>
        <span className="font-ui text-meta text-ink-3">kcal</span>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={over ? 'over' : 'left'}
            className="ml-auto font-ui text-meta text-ink-3"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={snappy}
          >
            {over ? `${num(-left)} over` : `${num(left)} left`}
          </motion.span>
        </AnimatePresence>
      </p>

      <div
        className="mt-3 h-[5px] rounded-sm bg-surface-sunken overflow-hidden"
        role="progressbar"
        aria-valuenow={Math.round(filled)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Calories against target"
      >
        <motion.div
          className="h-full rounded-sm bg-ink"
          initial={false}
          animate={{ width: `${filled}%` }}
          transition={smooth}
        />
      </div>

      <form onSubmit={submit} className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] gap-2.5">
        <TextInput
          value={label}
          maxLength={28}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="What did you eat?"
          aria-label="What did you eat"
        />
        <div className="w-[150px] shrink-0">
          <Stepper
            label="Calories"
            value={kcal}
            step={KCAL_STEP}
            min={KCAL_STEP}
            max={4000}
            unit="kcal"
            onChange={setKcal}
          />
        </div>
        <Button type="submit" variant="primary" icon="add" className="col-span-2">
          Add
        </Button>
      </form>

      {/* The day's entries, newest last, in the order they were eaten.
          The card is one fixed size whatever is logged. This box used to be a min and a
          max height, so from the fourth entry the card — and the weight card beside it,
          which the grid stretches to match — grew a row at a time and then stopped. The
          list is now absolutely positioned, so its length cannot size anything: the box
          takes the room the card has, and the entries scroll inside it. The height shows
          three rows and the top of a fourth, which is the hint that there is more. */}
      <div className="relative mt-5 flex-1 min-h-[132px]">
        <div
          ref={listRef}
          className="absolute inset-y-0 left-0 -right-1 pr-1 overflow-y-auto no-scrollbar"
        >
          {entries.length ? (
            <motion.ul layout className="space-y-px" transition={smooth}>
              <AnimatePresence mode="popLayout" initial={false}>
                {entries.map((e) => (
                  <motion.li
                    key={e.id}
                    layout
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    transition={smooth}
                    className="group flex items-center gap-3 py-2 border-b border-hairline last:border-0"
                  >
                    {/* A name is optional, and a column of "Unnamed" says less than nothing
                      — the figure beside it is the whole entry. */}
                    <span
                      className={`min-w-0 flex-1 truncate text-body-sm ${
                        e.label ? 'text-ink' : 'text-ink-4'
                      }`}
                    >
                      {e.label || '—'}
                    </span>
                    <span className="figure text-num-sm text-ink-2 shrink-0">{num(e.kcal)}</span>
                    <button
                      type="button"
                      onClick={() => removeMeal(e.id)}
                      aria-label={`Remove ${e.label || 'entry'}`}
                      className="pressable grid place-items-center w-6 h-6 shrink-0 rounded text-ink-4 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-action-soft hover:text-ink"
                    >
                      <Icon name="close" className="text-[15px]" />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          ) : (
            <p className="text-meta text-ink-4 py-2">Nothing logged today.</p>
          )}
        </div>
      </div>
    </section>
  );
}
