import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button, IconButton } from '../../components/ui/Button';
import { Segmented, TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Panel } from '../../components/ui/Panel';
import { Select } from '../../components/ui/Select';
import { Stepper } from '../../components/ui/Stepper';
import { dkey, pkey, today as todayFn } from '../../domain/dates';
import { amountOf, recentEntries, searchFoods, type Food } from '../../domain/food';
import { microsFor } from '../../domain/micros';
import { GRAMS_LIMITS, KCAL_ENTRY_LIMITS } from '../../domain/nutrition';
import { MEAL_SLOTS, type MealEntry, type MealSlot } from '../../domain/types';
import { useI18n, type I18n } from '../../i18n';
import { snappy } from '../../lib/motion';
import { searchOnline } from '../../lib/openFoodFacts';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';
import { MacroTiles, MicroList, NutrientIcon } from './Nutrients';
import { useFoods } from './useFoods';
import { useMicros } from './useMicros';

/** How long typing has to stop before the words are looked up online. */
const ONLINE_AFTER_MS = 700;

type Online =
  | { status: 'idle' | 'loading' | 'offline' | 'failed'; foods: Food[] }
  | { status: 'done'; foods: Food[] };

/** Packaged products for the words, once the typing has stopped. */
function useOnlineFoods(query: string): Online {
  const [online, setOnline] = useState<Online>({ status: 'idle', foods: [] });
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setOnline({ status: 'idle', foods: [] });
      return;
    }
    setOnline({ status: 'loading', foods: [] });
    let live = true;
    const id = setTimeout(() => {
      void searchOnline(q).then((r) => {
        if (!live) return;
        setOnline(
          'foods' in r ? { status: 'done', foods: r.foods } : { status: r.error, foods: [] },
        );
      });
    }, ONLINE_AFTER_MS);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [query]);
  return online;
}

/**
 * Adding something eaten, the way a food diary does it (the owner wanted FatSecret,
 * October 2026): pick the meal, search, choose a food, say how much, add. The sheet stays
 * open for the next food; Done closes it.
 *
 * Search is the foods kept in the app first, at once and offline (USDA FoodData Central),
 * then packaged products from Open Food Facts once the typing stops. With nothing typed it
 * offers what was eaten lately, to add again in one press, and a quick add of calories
 * alone. A food's amount is a measure ("1 large", "1 cup") times a count, or grams; its
 * calories and grams of protein, carbohydrate and fat follow as the amount changes.
 */
export function FoodPanel({
  slot: firstSlot,
  dateKey,
  onClose,
}: {
  slot: MealSlot;
  /** The day the food goes on: the one the page shows, today unless a day before is open. */
  dateKey: string;
  onClose: () => void;
}) {
  const tx = useI18n();
  const isToday = dateKey === dkey(todayFn());
  const addMeal = useAppStore((s) => s.addMeal);
  const meals = useAppStore((s) => s.data.meals);
  const index = useFoods();
  const [slot, setSlot] = useState<MealSlot>(firstSlot);
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<Food | null>(null);
  const local = useMemo(() => (index ? searchFoods(index, query) : []), [index, query]);
  const online = useOnlineFoods(query);
  const recent = useMemo(() => recentEntries(meals), [meals]);
  const meal = tx.t(`meal.${slot}`);

  function add(entry: Omit<MealEntry, 'id' | 'slot'>) {
    addMeal({ ...entry, slot }, dateKey);
    toast.done(
      entry.label
        ? tx.t('food.added', { name: entry.label, meal })
        : tx.t('food.quickAdded', { n: tx.num(entry.kcal), meal }),
    );
  }

  return (
    <Panel
      title={
        isToday ? tx.t('food.title') : tx.t('food.titleOn', { date: tx.longDate(pkey(dateKey)) })
      }
      onClose={onClose}
      wide
      footer={
        chosen ? null : (
          <>
            <p className="mr-auto self-center text-meta text-ink-3">{tx.t('food.source')}</p>
            <Button variant="primary" onClick={onClose}>
              {tx.t('common.done')}
            </Button>
          </>
        )
      }
    >
      <div className="space-y-5">
        <Segmented
          label={tx.t('food.meal')}
          value={slot}
          onChange={setSlot}
          options={MEAL_SLOTS.map((s) => ({ value: s, label: tx.t(`meal.${s}`) }))}
        />

        <AnimatePresence mode="wait" initial={false}>
          {chosen ? (
            <motion.div
              key="amount"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={snappy}
            >
              <Amount
                food={chosen}
                meal={meal}
                tx={tx}
                onBack={() => setChosen(null)}
                onAdd={(entry) => {
                  add(entry);
                  setChosen(null);
                }}
              />
            </motion.div>
          ) : (
            <motion.div
              key="search"
              className="space-y-5"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={snappy}
            >
              <div className="relative">
                <Icon
                  name="search"
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-ink-3 pointer-events-none"
                />
                <TextInput
                  value={query}
                  autoFocus
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={tx.t('food.search')}
                  aria-label={tx.t('food.search')}
                  className="pl-10"
                />
              </div>

              {query.trim() ? (
                <>
                  <Section title={tx.t('food.kept')}>
                    {!index ? (
                      <Note>{tx.t('food.loading')}</Note>
                    ) : local.length ? (
                      <FoodList foods={local} tx={tx} onPick={setChosen} />
                    ) : (
                      <Note>{tx.t('food.noneKept')}</Note>
                    )}
                  </Section>
                  <Section title={tx.t('food.online')}>
                    {online.status === 'done' ? (
                      online.foods.length ? (
                        <FoodList foods={online.foods} tx={tx} onPick={setChosen} />
                      ) : (
                        <Note>{tx.t('food.onlineNone')}</Note>
                      )
                    ) : (
                      <Note>
                        {online.status === 'loading'
                          ? tx.t('food.onlineLoading')
                          : online.status === 'offline'
                            ? tx.t('food.onlineOffline')
                            : online.status === 'failed'
                              ? tx.t('food.onlineFailed')
                              : tx.t('food.onlineIdle')}
                      </Note>
                    )}
                  </Section>
                </>
              ) : (
                <>
                  <QuickAdd tx={tx} onAdd={(kcal) => add({ label: '', kcal })} />
                  {recent.length ? (
                    <Section title={tx.t('food.recent')}>
                      <ul className="divide-y divide-hairline">
                        {recent.map((e) => (
                          <li key={e.id}>
                            <Row
                              title={e.label}
                              detail={e.portion ?? ''}
                              kcal={e.kcal}
                              icon="add"
                              tx={tx}
                              onClick={() =>
                                add({
                                  label: e.label,
                                  kcal: e.kcal,
                                  protein: e.protein,
                                  fat: e.fat,
                                  carbs: e.carbs,
                                  grams: e.grams,
                                  portion: e.portion,
                                  food: e.food,
                                })
                              }
                            />
                          </li>
                        ))}
                      </ul>
                    </Section>
                  ) : null}
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Panel>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <p className="font-ui text-label uppercase text-ink-3 mb-1">{title}</p>
      {children}
    </section>
  );
}

const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="py-2 text-body-sm text-ink-3">{children}</p>
);

/** Foods found: each with its first measure's calories, or 100 g's. */
function FoodList({ foods, tx, onPick }: { foods: Food[]; tx: I18n; onPick: (f: Food) => void }) {
  return (
    <ul className="divide-y divide-hairline">
      {foods.map((f) => {
        const m = f.measures[0];
        const detail = m
          ? tx.t('food.perMeasure', { measure: m.label, kcal: tx.num(amountOf(f, m.grams).kcal) })
          : tx.t('food.per100', { kcal: tx.num(f.kcal) });
        return (
          <li key={f.id}>
            <Row
              title={f.name}
              detail={f.brand ? `${f.brand} · ${detail}` : detail}
              icon="chevron_right"
              tx={tx}
              onClick={() => onPick(f)}
            />
          </li>
        );
      })}
    </ul>
  );
}

function Row({
  title,
  detail,
  kcal,
  icon,
  tx,
  onClick,
}: {
  title: string;
  detail: string;
  kcal?: number;
  icon: string;
  tx: I18n;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full -mx-2 px-2 py-2.5 rounded flex items-center gap-3 text-left transition-colors duration-1 ease-out hover:bg-surface-hover"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body-sm text-ink">{title}</span>
        {detail ? <span className="block truncate text-meta text-ink-3">{detail}</span> : null}
      </span>
      {kcal !== undefined ? (
        <span className="figure text-num-sm text-ink shrink-0">{tx.num(kcal)} kcal</span>
      ) : null}
      <Icon name={icon} className="text-[18px] text-ink-3 shrink-0" />
    </button>
  );
}

/** Calories alone, for something with no label to search for. */
function QuickAdd({ tx, onAdd }: { tx: I18n; onAdd: (kcal: number) => void }) {
  const [kcal, setKcal] = useState(300);
  return (
    <Section title={tx.t('food.quick')}>
      <form
        className="grid grid-cols-[minmax(0,220px)_auto] gap-2.5 justify-start"
        onSubmit={(e) => {
          e.preventDefault();
          onAdd(kcal);
        }}
      >
        <Stepper
          label={tx.t('food.quick')}
          value={kcal}
          step={10}
          min={KCAL_ENTRY_LIMITS.min}
          max={KCAL_ENTRY_LIMITS.max}
          unit="kcal"
          onChange={setKcal}
          onSubmit={onAdd}
        />
        <Button type="submit" icon="add">
          {tx.t('common.add')}
        </Button>
      </form>
    </Section>
  );
}

/**
 * How much of a food: a measure and a count of it, or grams. What it comes to follows the
 * amount as it changes.
 */
function Amount({
  food,
  meal,
  tx,
  onBack,
  onAdd,
}: {
  food: Food;
  meal: string;
  tx: I18n;
  onBack: () => void;
  onAdd: (entry: Omit<MealEntry, 'id' | 'slot'>) => void;
}) {
  // The first measure, else grams (100 to start: the figures on every label).
  const [measure, setMeasure] = useState(food.measures.length ? '0' : 'g');
  const [count, setCount] = useState(food.measures.length ? 1 : 100);
  const byGrams = measure === 'g';
  const m = byGrams ? null : food.measures[Number(measure)];
  const grams = byGrams ? count : count * (m?.grams ?? 0);
  const total = amountOf(food, grams);
  const micros = useMicros(food);
  const micro = micros ? microsFor(micros, grams) : [];
  const portion = byGrams
    ? tx.t('food.gramsOf', { n: tx.num(count) })
    : count === 1
      ? m!.label
      : tx.t('food.servings', { n: tx.fixed(count, count % 1 ? 1 : 0), measure: m!.label });

  return (
    <div className="space-y-5">
      {/* Back sits where a way back is looked for, before the food's name; it sat beside
          Add at the foot, where the owner found it out of place. */}
      <div className="flex items-start gap-2">
        <IconButton
          icon="arrow_back"
          label={tx.t('food.back')}
          variant="ghost"
          size="sm"
          className="-ml-1.5 shrink-0"
          onClick={onBack}
        />
        <div className="min-w-0 pt-0.5">
          <p className="font-sans text-title-md text-ink">{food.name}</p>
          {food.brand ? <p className="mt-0.5 text-meta text-ink-3">{food.brand}</p> : null}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="min-w-0">
          <p className="font-ui text-label uppercase text-ink-3 mb-2">{tx.t('food.measure')}</p>
          <Select
            label={tx.t('food.measure')}
            value={measure}
            onChange={(v) => {
              setMeasure(v);
              setCount(v === 'g' ? Math.round(grams) || 100 : 1);
            }}
            options={[
              ...food.measures.map((x, i) => ({
                value: String(i),
                label: tx.t('food.measureGrams', { measure: x.label, g: tx.num(x.grams) }),
              })),
              { value: 'g', label: tx.t('food.grams') },
            ]}
          />
        </div>
        <div className="min-w-0">
          <p className="font-ui text-label uppercase text-ink-3 mb-2">{tx.t('food.amount')}</p>
          <Stepper
            label={tx.t('food.amount')}
            value={count}
            step={byGrams ? 10 : 0.5}
            min={byGrams ? GRAMS_LIMITS.min : 0.5}
            max={byGrams ? GRAMS_LIMITS.max : 20}
            decimals={byGrams ? 0 : 1}
            unit={byGrams ? 'g' : undefined}
            onChange={setCount}
          />
        </div>
      </div>

      <div className="rounded-md bg-surface-sunken p-4 md:p-5">
        <p className="flex items-center gap-2">
          <span className="grid place-items-center w-9 h-9 rounded-full bg-surface text-ink-2">
            <NutrientIcon name="kcal" className="text-[20px]" />
          </span>
          <span className="figure text-num-xl text-ink">{tx.num(total.kcal)}</span>
          <span className="font-ui text-meta text-ink-3">kcal · {portion}</span>
        </p>
        <div className="mt-3.5">
          <MacroTiles protein={total.protein} carbs={total.carbs} fat={total.fat} tx={tx} />
        </div>
      </div>

      {/* The one thing to do here, the width of the sheet. */}
      <Button
        variant="primary"
        size="lg"
        block
        icon="add"
        disabled={total.kcal < 1}
        onClick={() =>
          onAdd({
            label: food.brand ? `${food.name} (${food.brand})` : food.name,
            kcal: total.kcal,
            protein: total.protein,
            fat: total.fat,
            carbs: total.carbs,
            grams: Math.round(grams * 10) / 10,
            portion,
            food: food.id,
          })
        }
      >
        {tx.t('food.addTo', { meal })}
      </Button>

      {/* What else is in it, for the amount chosen: under the buttons, so a long list never
          pushes Add out of reach. */}
      <section className="pt-5 border-t border-hairline">
        <p className="font-ui text-label uppercase text-ink-3 mb-3">{tx.t('food.micros')}</p>
        {micros === undefined ? (
          <Note>{tx.t('food.microsLoading')}</Note>
        ) : micro.length ? (
          <>
            <MicroList items={micro} tx={tx} />
            <p className="mt-4 text-meta text-ink-4">{tx.t('food.dvNote')}</p>
          </>
        ) : (
          <Note>{tx.t('food.microsNone')}</Note>
        )}
      </section>
    </div>
  );
}
