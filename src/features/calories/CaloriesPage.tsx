import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { caloriesHero } from '../../assets/backgrounds';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { Button, IconButton } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { WEEK, addDays, dkey, pkey, today as todayFn } from '../../domain/dates';
import { slotOf } from '../../domain/food';
import {
  eatenAverage,
  kcalGoal,
  kcalWeek,
  latestWeight,
  mealsOn,
  totalsOf,
  weightSeries,
} from '../../domain/nutrition';
import { macroTargets, type Macros } from '../../domain/plan';
import { MEAL_SLOTS, type MealEntry, type MealSlot } from '../../domain/types';
import { useI18n, type I18n } from '../../i18n';
import { smooth } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';
import { CalorieGoalPanel } from './CalorieGoalPanel';
import { FoodPanel } from './FoodPanel';
import { MacroInline, NutrientIcon } from './Nutrients';
import { preloadFoods } from './useFoods';
import { preloadMicros } from './useMicros';

/** Each section rises in after the one above, as on the Gym page. */
const rise = (i: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { ...smooth, delay: i * 0.07 },
});

const MACROS = ['protein', 'carbs', 'fat'] as const;

/**
 * Calories as a food diary (the owner wanted it to work like FatSecret, October 2026):
 * the day against the eating goal and its protein, carbohydrate and fat, then the day's
 * meals, breakfast to snacks, each with what was eaten, and the week.
 *
 * A food is searched and weighed in the sheet (`FoodPanel`): the USDA's foods kept in the
 * app, offline, and packaged products from Open Food Facts online. Calories burned are not
 * counted any more: the owner had them removed, since what a day burns cannot be known
 * well enough to plan against.
 *
 * A log, not a habit: no ramp and no colour. Eating is a goal to reach, not an allowance;
 * going past it is information, not a failure — a bar stops full and the figure says by
 * how much. The macro goals follow from the eating goal, the latest weight and the goal
 * (`macroTargets`).
 */
function CaloriesPageInner() {
  const meals = useAppStore((s) => s.data.meals);
  const goals = useAppStore((s) => s.data.goals);
  const weights = useAppStore((s) => s.data.weights);
  const profile = useAppStore((s) => s.data.profile);
  const removeMeal = useAppStore((s) => s.removeMeal);
  const since = useAppStore((s) => s.data.since);
  const tx = useI18n();
  // The sheet: open on a meal, or closed.
  const [adding, setAdding] = useState<MealSlot | null>(null);
  const [goalOpen, setGoalOpen] = useState(false);
  // The day the diary shows: today, or a day before, to enter what was not entered on it
  // (the arrows by the date, as a food diary has them, or a day pressed in the week). The
  // page starts again on today at midnight, as every page does.
  const [shown, setShown] = useState(() => dkey(todayFn()));

  // The foods are read while the page is idle, so the sheet never waits on them.
  useEffect(() => {
    // The foods, then their vitamins and minerals, while the page is idle.
    // A failure here is quiet: the sheet asks again when it opens (`loadOnce`).
    const id = setTimeout(
      () =>
        void preloadFoods()
          .then(() => preloadMicros())
          .catch(() => undefined),
      400,
    );
    return () => clearTimeout(id);
  }, []);

  const t = todayFn();
  const isToday = shown === dkey(t);
  const shownDate = pkey(shown);
  const entries = mealsOn(meals, shown);
  const day = totalsOf(entries);
  const eat = kcalGoal(day.kcal, goals.eat);
  const weight = latestWeight(weightSeries(weights, t, 90));
  const targets = macroTargets(goals.eat, weight?.kg, profile.goal);
  const average = eatenAverage(kcalWeek(meals, t));
  const hero = caloriesHero();

  const aim =
    profile.goal && profile.goal !== 'maintain' && profile.targetKg !== null
      ? tx.t(`calories.aim.${profile.goal}`, { kg: tx.fixed(profile.targetKg, 1) })
      : profile.goal === 'maintain'
        ? tx.t('calories.aim.maintain')
        : null;
  const line = [
    aim,
    weight ? tx.t('calories.weightLine', { kg: tx.fixed(weight.kg, 1) }) : null,
    average ? tx.t('calories.averageLine', { n: tx.num(average) }) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <>
      <motion.section
        {...rise(0)}
        className="on-dark relative isolate overflow-hidden rounded-lg px-6 md:px-9 py-7 md:py-8"
        aria-label={tx.t('nav.calories')}
      >
        {hero ? (
          <img
            src={hero}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 -z-10 w-full h-full object-cover"
          />
        ) : null}
        {/* In colour (the owner: it was grey and so dark the page had no colour at all),
            darker on the left where the words are and clearer to the right. */}
        <div
          className="absolute inset-0 -z-10"
          aria-hidden="true"
          style={{
            background:
              'linear-gradient(90deg, rgba(10,10,9,0.74) 0%, rgba(10,10,9,0.6) 45%, rgba(10,10,9,0.3) 100%)',
          }}
        />
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            {/* The day, with a step back and one forward (never past today, never before
                the first day). Held to the eyebrow's height, so the hero does not grow. */}
            <div className="-my-2 -ml-2 flex items-center gap-1">
              <IconButton
                icon="chevron_left"
                label={tx.t('calories.dayBefore')}
                variant="onDark"
                size="sm"
                disabled={shown <= since}
                onClick={() => setShown(dkey(addDays(shownDate, -1)))}
              />
              <p className="font-ui text-label uppercase text-white/70">
                {tx.t('calories.eyebrow', { date: tx.longDate(shownDate) })}
              </p>
              <IconButton
                icon="chevron_right"
                label={tx.t('calories.dayAfter')}
                variant="onDark"
                size="sm"
                disabled={isToday}
                onClick={() => setShown(dkey(addDays(shownDate, 1)))}
              />
            </div>
            <h1 className="mt-2 font-display text-display text-white">
              <AnimatedNumber value={day.kcal} step={10} format={tx.num} />{' '}
              <span className="font-sans text-title-lg text-white/70">
                {tx.t('calories.ofGoal', { goal: tx.num(goals.eat) })}
              </span>
            </h1>
            <p className="mt-1 font-ui text-meta text-white/75">
              {eat.over > 0
                ? tx.t('kcal.over', { n: tx.num(eat.over) })
                : eat.toGo > 0
                  ? tx.t('kcal.toGo', { n: tx.num(eat.toGo) })
                  : tx.t('kcal.reached')}
            </p>
          </div>
          {/* The day's goal: this page's setting, kept on this page. Food is added from its
              meal's card; an Add food here as well was one too many (the owner). */}
          <Button variant="onDark" icon="tune" onClick={() => setGoalOpen(true)}>
            {tx.t('calories.goalButton')}
          </Button>
        </div>

        <div className="mt-7 grid gap-x-8 gap-y-5 sm:grid-cols-3 max-w-[720px]">
          {MACROS.map((m) => (
            <MacroBar key={m} name={m} value={day[m]} target={targets[m]} tx={tx} />
          ))}
        </div>
        {line ? <p className="mt-6 font-ui text-meta text-white/70">{line}</p> : null}
      </motion.section>

      <motion.div {...rise(1)} className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {MEAL_SLOTS.map((slot) => (
          <MealCard
            key={slot}
            slot={slot}
            entries={entries.filter((e) => slotOf(e) === slot)}
            tx={tx}
            onAdd={() => setAdding(slot)}
            onRemove={(id) => removeMeal(id, shown)}
          />
        ))}
      </motion.div>

      <motion.div {...rise(2)}>
        <WeekCard shown={shown} onPick={setShown} />
      </motion.div>

      <AnimatePresence>
        {adding ? (
          <FoodPanel key="food" slot={adding} dateKey={shown} onClose={() => setAdding(null)} />
        ) : goalOpen ? (
          <CalorieGoalPanel key="goal" onClose={() => setGoalOpen(false)} />
        ) : null}
      </AnimatePresence>
    </>
  );
}

/** A macro on the hero: grams eaten against the day's goal, and its bar. Ink, not the ramp. */
function MacroBar({
  name,
  value,
  target,
  tx,
}: {
  name: keyof Macros;
  value: number;
  target: number;
  tx: I18n;
}) {
  const { filled } = kcalGoal(value, target);
  return (
    <div className="min-w-0">
      <p className="flex items-baseline justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-ui text-label uppercase text-white/70">
          <NutrientIcon name={name} className="text-[14px] text-white/80" />
          {tx.t(`macro.${name}`)}
        </span>
        <span className="figure font-ui text-meta text-white">
          {tx.t('calories.gramsOf', { n: tx.num(Math.round(value)), target: tx.num(target) })}
        </span>
      </p>
      <div
        className="mt-2 h-[5px] rounded-sm bg-white/15 overflow-hidden"
        role="progressbar"
        aria-valuenow={Math.round(filled * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={tx.t('calories.macroAgainst', { macro: tx.t(`macro.${name}`) })}
      >
        <motion.div
          className="h-full rounded-sm bg-white"
          initial={false}
          animate={{ width: `${filled * 100}%` }}
          transition={smooth}
        />
      </div>
    </div>
  );
}

/** Whether any grams are known: a quick add names only calories, and "0 g" would be untrue. */
const hasMacros = (t: { protein?: number; carbs?: number; fat?: number }): boolean =>
  !!(t.protein || t.carbs || t.fat);

/**
 * Every meal's list is four foods tall, whatever was eaten. It was only capped, so each card
 * grew with every food until the cap, and the one beside it with it; the owner wanted them
 * fixed. A fifth scrolls inside the box, which follows the newest down; a slim scrollbar
 * (`scroll-inset`) and a fade at its foot say there is more. An empty one holds the place
 * with a dashed Add food.
 */
const FOOD_ROW = 56;
const FOOD_BOX = FOOD_ROW * 4;

/**
 * One meal of the day: its calories and grams, what was eaten in it, and a button to add to
 * it.
 */
function MealCard({
  slot,
  entries,
  tx,
  onAdd,
  onRemove,
}: {
  slot: MealSlot;
  entries: MealEntry[];
  tx: I18n;
  onAdd: () => void;
  onRemove: (id: string) => void;
}) {
  const total = totalsOf(entries);
  const meal = tx.t(`meal.${slot}`);

  // Follow a new food to the foot of the box (only on an add; a removal stays put), and
  // keep the fade while anything is below what shows.
  const listRef = useRef<HTMLUListElement>(null);
  const seen = useRef(entries.length);
  const [more, setMore] = useState(false);
  const measure = useCallback(() => {
    const list = listRef.current;
    setMore(!!list && list.scrollHeight - list.scrollTop - list.clientHeight > 2);
  }, []);
  useEffect(() => {
    const list = listRef.current;
    if (list && entries.length > seen.current) {
      list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
    }
    seen.current = entries.length;
    measure();
  }, [entries.length, measure]);

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7 flex flex-col"
      aria-label={meal}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-sans text-title-md text-ink">{meal}</h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-meta text-ink-3">
            {entries.length ? (
              <>
                <span className="inline-flex items-center gap-0.5">
                  <NutrientIcon name="kcal" className="text-[13px] text-ink-4" />
                  <span className="figure">{tx.t('calories.kcal', { n: tx.num(total.kcal) })}</span>
                </span>
                {hasMacros(total) ? (
                  <MacroInline
                    protein={total.protein}
                    carbs={total.carbs}
                    fat={total.fat}
                    tx={tx}
                  />
                ) : null}
              </>
            ) : (
              tx.t('calories.nothingYet')
            )}
          </p>
        </div>
        <IconButton
          icon="add"
          label={tx.t('food.addTo', { meal })}
          variant="secondary"
          size="sm"
          onClick={onAdd}
        />
      </div>

      <div className="relative mt-4" style={{ height: FOOD_BOX }}>
        {entries.length ? (
          // `layoutScroll`, and no `layout` of its own: a full layout animation on a box
          // scales it, and the rows inside are measured against its scroll.
          <motion.ul
            ref={listRef}
            layoutScroll
            onScroll={measure}
            className="h-full overflow-y-auto scroll-inset"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {entries.map((e) => (
                <motion.li
                  key={e.id}
                  layout="position"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 12 }}
                  transition={smooth}
                  style={{ height: FOOD_ROW }}
                  className="group flex items-center gap-3 border-b border-hairline last:border-0"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body-sm text-ink">
                      {e.label || tx.t('calories.quickAdd')}
                    </span>
                    <span className="flex items-center gap-2.5 min-w-0 text-meta text-ink-3">
                      {e.portion ? <span className="truncate">{e.portion}</span> : null}
                      {hasMacros(e) ? (
                        <span className="shrink-0">
                          <MacroInline
                            protein={e.protein ?? 0}
                            carbs={e.carbs ?? 0}
                            fat={e.fat ?? 0}
                            tx={tx}
                          />
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span className="figure text-num-sm text-ink shrink-0">
                    {tx.num(e.kcal)} kcal
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemove(e.id)}
                    aria-label={tx.t('calories.remove', {
                      name: e.label || tx.t('calories.quickAdd'),
                    })}
                    className="pressable tap-pad grid place-items-center w-6 h-6 shrink-0 rounded text-ink-4 opacity-0 group-hover:opacity-100 [@media(hover:none)]:opacity-100 focus-visible:opacity-100 hover:bg-action-soft hover:text-ink"
                  >
                    <Icon name="close" className="text-[15px]" />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        ) : (
          <button
            type="button"
            onClick={onAdd}
            className="pressable w-full h-full flex flex-col items-center justify-center gap-1.5 rounded border border-dashed border-hairline-strong font-ui text-button-sm text-ink-3 hover:text-ink hover:bg-action-soft"
          >
            <Icon name="add" className="text-[20px]" />
            {tx.t('food.title')}
          </button>
        )}
        {/* There is more below. */}
        <AnimatePresence>
          {more ? (
            <motion.span
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-2.5 bottom-0 h-10 bg-gradient-to-t from-surface to-transparent"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={smooth}
            />
          ) : null}
        </AnimatePresence>
      </div>
    </section>
  );
}

/**
 * The week, Monday first: a bar for what was eaten each day, read against the eating goal
 * (the dashed line). Ink throughout. A day so far is pressed to show it above (the arrows by
 * the date are the keyboard's way); the ring marks the day shown.
 */
function WeekCard({ shown, onPick }: { shown: string; onPick: (key: string) => void }) {
  const meals = useAppStore((s) => s.data.meals);
  const goal = useAppStore((s) => s.data.goals.eat);
  const tx = useI18n();
  const week = kcalWeek(meals, todayFn());
  const top = Math.max(goal, ...week.map((d) => d.eaten), 1) * 1.1;

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7"
      aria-label={tx.t('calories.weekTitle')}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-sans text-title-md text-ink">{tx.t('calories.weekTitle')}</h2>
        <p className="flex items-center gap-2 font-ui text-meta text-ink-3">
          <span
            aria-hidden="true"
            className="inline-block w-5 border-t border-dashed border-ink-3"
          />
          {tx.t('calories.goalLine', { n: tx.num(goal) })}
        </p>
      </div>
      <div className="mt-5 relative h-44 grid grid-cols-7 gap-3 items-end">
        <span
          aria-hidden="true"
          className="absolute inset-x-0 border-t border-dashed border-hairline-strong"
          style={{ bottom: `${(goal / top) * 100}%` }}
        />
        {week.map((d) => (
          <span
            key={d.key}
            className={`relative h-full flex items-end ${d.future ? '' : 'cursor-pointer'}`}
            onClick={d.future ? undefined : () => onPick(d.key)}
          >
            <motion.span
              className={`block w-full rounded-sm ${
                d.eaten > 0 ? 'bg-ink' : d.future ? 'bg-transparent' : 'bg-surface-sunken'
              } ${d.key === shown ? 'shadow-[inset_0_0_0_1.5px_rgb(var(--c-ink-3))]' : ''}`}
              initial={false}
              animate={{ height: `${Math.max(d.eaten > 0 ? 3 : 1.5, (d.eaten / top) * 100)}%` }}
              transition={smooth}
            />
          </span>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-7 gap-3">
        {week.map((d, i) => (
          <span
            key={d.key}
            className={`flex flex-col items-center text-center min-w-0 ${
              d.future ? '' : 'cursor-pointer'
            }`}
            onClick={d.future ? undefined : () => onPick(d.key)}
          >
            <span className={`font-ui text-label ${d.key === shown ? 'text-ink' : 'text-ink-3'}`}>
              {tx.day(WEEK[i], 'min')}
            </span>
            <span className="mt-1 figure text-num-sm text-ink truncate max-w-full">
              {d.future ? '' : tx.num(d.eaten)}
            </span>
          </span>
        ))}
      </div>
    </section>
  );
}

export const CaloriesPage = memo(CaloriesPageInner);
