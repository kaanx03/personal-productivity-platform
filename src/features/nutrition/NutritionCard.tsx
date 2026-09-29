import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { Button } from '../../components/ui/Button';
import { Segmented } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Stepper } from '../../components/ui/Stepper';
import { dkey, today as todayFn } from '../../domain/dates';
import { burnedOn, kcalGoal, kcalOn, mealsOn } from '../../domain/nutrition';
import { useI18n } from '../../i18n';
import { smooth, snappy } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';

/** One press of the stepper: the granularity a label on a packet is written in. */
const KCAL_STEP = 10;

type Side = 'in' | 'out';

/**
 * Calories in and out.
 *
 * Two goals, each with its own bar: what to eat and what to burn (both set in Settings).
 * Eating is a goal to reach, not an allowance — it used to be one target with the burn
 * netted against it, which the owner replaced with the two. Two lists sit behind one
 * switch: what was eaten, and what was burned.
 *
 * Only the number is asked for. There was a field for what was eaten, and the owner never
 * wanted to type it — the calories are the entry. Older entries keep their names.
 *
 * A log, not a habit — so there is no ramp and no colour here. Going past a goal is
 * information, not a failure: the bar stops full and the line says by how much.
 */
export function NutritionCard() {
  const meals = useAppStore((s) => s.data.meals);
  const burned = useAppStore((s) => s.data.burned);
  const addMeal = useAppStore((s) => s.addMeal);
  const removeMeal = useAppStore((s) => s.removeMeal);
  const addBurn = useAppStore((s) => s.addBurn);
  const removeBurn = useAppStore((s) => s.removeBurn);
  const eatTarget = useAppStore((s) => s.data.goals.eat);
  const burnTarget = useAppStore((s) => s.data.goals.burn);
  const [side, setSide] = useState<Side>('in');
  const tx = useI18n();

  const key = dkey(todayFn());
  const eaten = kcalOn(meals, key);
  const out = burnedOn(burned, key);
  const entries = side === 'in' ? mealsOn(meals, key) : (burned[key] ?? []);

  const [kcal, setKcal] = useState(400);

  function add(value: number) {
    if (side === 'in') addMeal('', value);
    else addBurn('', value);
  }

  // The list is newest last and its box never grows, so a new entry lands below the fold
  // once a few are logged. Follow it down — only on an add; a removal stays where it is.
  const listRef = useRef<HTMLDivElement>(null);
  const shown = useRef(entries.length);
  useEffect(() => {
    const list = listRef.current;
    if (list && entries.length > shown.current) {
      list.scrollTo({
        top: list.scrollHeight,
        behavior: 'smooth',
      });
    }
    shown.current = entries.length;
  }, [entries.length]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    add(kcal);
  }

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7 flex flex-col"
      aria-label={tx.t('kcal.aria')}
    >
      <h2 className="font-sans text-title-md text-ink">{tx.t('kcal.title')}</h2>

      <Goal value={eaten} target={eatTarget} verb="eaten" size="xl" className="mt-4" />
      <Goal value={out} target={burnTarget} verb="burned" size="lg" className="mt-4" />

      <div className="mt-5">
        <Segmented
          label={tx.t('kcal.side')}
          value={side}
          onChange={setSide}
          options={[
            { value: 'in', label: tx.t('kcal.eaten') },
            { value: 'out', label: tx.t('kcal.burned') },
          ]}
        />
      </div>

      <form
        onSubmit={submit}
        className="mt-3 grid grid-cols-[minmax(0,200px)_minmax(0,1fr)] gap-2.5"
      >
        <Stepper
          label={side === 'in' ? tx.t('kcal.caloriesEaten') : tx.t('kcal.caloriesBurned')}
          value={kcal}
          step={KCAL_STEP}
          min={KCAL_STEP}
          max={4000}
          unit="kcal"
          onChange={setKcal}
          onSubmit={add}
        />
        <Button type="submit" variant="primary" icon="add">
          {side === 'in' ? tx.t('kcal.addEaten') : tx.t('kcal.addBurned')}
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
                {entries.map((e, i) => (
                  <motion.li
                    key={e.id}
                    layout
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    transition={smooth}
                    className="group flex items-center gap-3 py-2 border-b border-hairline last:border-0"
                  >
                    {/* The figure is the entry. A name only shows on an older one that has it. */}
                    <span className="w-5 shrink-0 font-ui text-meta text-ink-4 figure">
                      {i + 1}
                    </span>
                    <span className="figure text-num-sm text-ink shrink-0">
                      {tx.num(e.kcal)} kcal
                    </span>
                    <span className="min-w-0 flex-1 truncate text-meta text-ink-3">{e.label}</span>
                    <button
                      type="button"
                      onClick={() => (side === 'in' ? removeMeal(e.id) : removeBurn(e.id))}
                      aria-label={tx.t('kcal.removeEntry', { n: i + 1, kcal: tx.num(e.kcal) })}
                      className="pressable grid place-items-center w-6 h-6 shrink-0 rounded text-ink-4 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-action-soft hover:text-ink"
                    >
                      <Icon name="close" className="text-[15px]" />
                    </button>
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          ) : (
            <p className="text-meta text-ink-4 py-2">
              {side === 'in' ? tx.t('kcal.nothingEaten') : tx.t('kcal.nothingBurned')}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * One goal: the day's figure against its target, what is still to go, and its bar. Eating
 * leads at the card's large size; burning follows a size down.
 */
function Goal({
  value,
  target,
  verb,
  size,
  className = '',
}: {
  value: number;
  target: number;
  verb: 'eaten' | 'burned';
  size: 'xl' | 'lg';
  className?: string;
}) {
  const { filled, toGo, over } = kcalGoal(value, target);
  const state = over > 0 ? 'over' : toGo > 0 ? 'toGo' : 'reached';
  const tx = useI18n();

  return (
    <div className={className}>
      <p className="flex items-baseline gap-2">
        <span className={`figure text-ink ${size === 'xl' ? 'text-num-xl' : 'text-num-lg'}`}>
          <AnimatedNumber value={value} step={KCAL_STEP} format={tx.num} />
        </span>
        <span className="font-ui text-meta text-ink-3">
          {tx.t(verb === 'eaten' ? 'kcal.ofEaten' : 'kcal.ofBurned', { target: tx.num(target) })}
        </span>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={state}
            className="ml-auto font-ui text-meta text-ink-3"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={snappy}
          >
            {state === 'over'
              ? tx.t('kcal.over', { n: tx.num(over) })
              : state === 'toGo'
                ? tx.t('kcal.toGo', { n: tx.num(toGo) })
                : tx.t('kcal.reached')}
          </motion.span>
        </AnimatePresence>
      </p>
      <div
        className="mt-2.5 h-[5px] rounded-sm bg-surface-sunken overflow-hidden"
        role="progressbar"
        aria-valuenow={Math.round(filled * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={tx.t(verb === 'eaten' ? 'kcal.againstEaten' : 'kcal.againstBurned')}
      >
        <motion.div
          className="h-full rounded-sm bg-ink"
          initial={false}
          animate={{ width: `${filled * 100}%` }}
          transition={smooth}
        />
      </div>
    </div>
  );
}
