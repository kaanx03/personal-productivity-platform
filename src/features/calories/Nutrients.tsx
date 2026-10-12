import { motion } from 'motion/react';
import { Icon } from '../../components/ui/Icon';
import { microText, type MicroAmount, type MicroGroup } from '../../domain/micros';
import type { I18n } from '../../i18n';
import { smooth } from '../../lib/motion';

/**
 * Calories and the three macros drawn as what they are (the owner wanted icons for them,
 * October 2026): a flame for energy, an egg for protein, bread for carbohydrate, a drop of
 * oil for fat. Ink, like every figure on the Calories page: none of this is progress toward
 * a goal, and the ramp's colours mean only that. Each icon is hidden from a screen reader,
 * which reads the word instead.
 */
const NUTRIENT_ICON = {
  kcal: 'local_fire_department',
  protein: 'egg_alt',
  carbs: 'bakery_dining',
  fat: 'water_drop',
} as const;

/** One nutrient's icon, for a place that sets its own size and colour (the hero's bars). */
export function NutrientIcon({
  name,
  className = '',
}: {
  name: keyof typeof NUTRIENT_ICON;
  className?: string;
}) {
  return <Icon name={NUTRIENT_ICON[name]} className={className} />;
}

type Macros = { protein: number; carbs: number; fat: number };
const MACROS = ['protein', 'carbs', 'fat'] as const;

/** What the amount comes to, macro by macro: a tile each, its icon in a round well. */
export function MacroTiles({ tx, ...m }: Macros & { tx: I18n }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {MACROS.map((k) => (
        <div key={k} className="min-w-0 flex items-center gap-2.5 rounded bg-surface px-3 py-2.5">
          <span className="grid place-items-center w-8 h-8 shrink-0 rounded-full bg-surface-sunken text-ink-2">
            <Icon name={NUTRIENT_ICON[k]} className="text-[17px]" />
          </span>
          <span className="min-w-0">
            <span className="block figure text-num-md text-ink">{tx.fixed(m[k], 1)} g</span>
            <span className="block font-ui text-label uppercase text-ink-3 truncate">
              {tx.t(`macro.${k}`)}
            </span>
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * The grams of a food or a meal in one quiet line, an icon to each: for the rows of a meal,
 * where "P 8 g · C 27 g · F 2 g" used to be.
 */
export function MacroInline({ tx, ...m }: Macros & { tx: I18n }) {
  return (
    <span className="inline-flex items-center gap-2.5 align-middle">
      {MACROS.map((k) => (
        <span key={k} className="inline-flex items-center gap-0.5">
          <Icon name={NUTRIENT_ICON[k]} className="text-[13px] text-ink-4" />
          <span className="figure">{tx.num(Math.round(m[k]))} g</span>
          <span className="sr-only">{tx.t(`macro.${k}`)}</span>
        </span>
      ))}
    </span>
  );
}

const GROUPS: { group: MicroGroup; icon: string }[] = [
  { group: 'vitamin', icon: 'pill' },
  { group: 'mineral', icon: 'diamond' },
  { group: 'extra', icon: 'eco' },
];

/**
 * The vitamins and minerals in the amount chosen, grouped, each with its share of an
 * adult's daily value and a thin ink bar of it (capped at the full width; the figure says
 * when it is more). Sugar has no daily value, so no bar.
 */
export function MicroList({ items, tx }: { items: MicroAmount[]; tx: I18n }) {
  return (
    <div className="space-y-5">
      {GROUPS.map(({ group, icon }) => {
        const rows = items.filter((i) => i.group === group);
        if (!rows.length) return null;
        return (
          <section key={group}>
            <h3 className="flex items-center gap-1.5 font-ui text-label uppercase text-ink-3">
              <Icon name={icon} className="text-[14px]" />
              {tx.t(`micro.group.${group}`)}
            </h3>
            <ul className="mt-2 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
              {rows.map((r) => (
                <li key={r.key} className="min-w-0">
                  <p className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-body-sm text-ink">{tx.t(`micro.${r.key}`)}</span>
                    <span className="shrink-0 font-ui text-meta text-ink-3">
                      <span className="figure text-ink">
                        {microText(r.amount)} {r.unit}
                      </span>
                      {r.pct !== null ? ` · ${tx.num(r.pct)}%` : ''}
                    </span>
                  </p>
                  {r.pct !== null ? (
                    <div className="mt-1 h-[3px] rounded-sm bg-surface-sunken overflow-hidden">
                      <motion.div
                        className="h-full rounded-sm bg-ink/70"
                        initial={false}
                        animate={{ width: `${Math.min(100, r.pct)}%` }}
                        transition={smooth}
                      />
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
