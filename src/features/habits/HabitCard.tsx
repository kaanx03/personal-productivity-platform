import { AnimatePresence, motion } from 'motion/react';
import { categoryImage } from '../../assets/backgrounds';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { Icon } from '../../components/ui/Icon';
import { Stepper } from '../../components/ui/Stepper';
import { isTimeUnit } from '../../domain/duration';
import { pct } from '../../domain/format';
import { scaleColor } from '../../domain/scale';
import type { HabitLink } from '../../domain/links';
import type { Habit } from '../../domain/types';
import { useI18n } from '../../i18n';
import { bouncy, smooth, snappy } from '../../lib/motion';

/**
 * How big the wall draws this card. `lg` is one or two habits filling the width, `md` three
 * side by side, `sm` the grid of four and more, `xs` two to a row on a phone. The
 * photograph scales with the card; the type and the padding step up with it, so a lone
 * habit reads as a hero rather than a small card blown up.
 */
export type HabitCardSize = 'xs' | 'sm' | 'md' | 'lg';

// The footer — the stepper, Mark done, Undo — spans the card at every size. The large
// card used to stop it at 360px; the owner wanted it as long as on the other cards.
const SIZE: Record<HabitCardSize, { pad: string; title: string; figure: string; check: string }> = {
  // Half a phone's width: the figure and the words a step down, and no percentage beside
  // them (it pushed the target off the card).
  xs: {
    pad: 'p-3.5',
    title: 'text-title-sm',
    figure: 'text-num-md',
    check: 'text-title-sm',
  },
  sm: {
    pad: 'p-5',
    title: 'text-title-sm',
    figure: 'text-num-lg',
    check: 'text-title-md',
  },
  md: {
    pad: 'p-5 lg:p-6',
    title: 'text-title-sm lg:text-title-md',
    figure: 'text-num-lg',
    check: 'text-title-md',
  },
  lg: {
    pad: 'p-5 md:p-7 lg:p-8',
    title: 'text-title-sm md:text-title-lg',
    figure: 'text-num-lg md:text-num-xl',
    check: 'text-title-md md:text-title-lg',
  },
};

type HabitCardProps = {
  habit: Habit;
  size?: HabitCardSize;
  /** CSS aspect ratio of the card; the wall picks it with the size. */
  aspect?: string;
  value: number;
  /**
   * The most the stepper takes (`entryMax`): past the target, so 12,345 steps typed on a
   * 10,000 goal are kept as 12,345. Pressing + still ends at the target, where the card is
   * done and the stepper gives way to Undo.
   */
  max: number;
  streak: number;
  /** True for one render after the goal is reached, so the stamp lands once. */
  celebrating: boolean;
  onSetValue: (next: number) => void;
  onToggle: () => void;
  onEdit: () => void;
  /**
   * A "times a week" habit: its streak counts weeks ("3w"). The card once read "2 of 4
   * this week" as well; the owner found it too much, so the streak is all it shows.
   */
  weekly?: boolean;
  /** The page this habit fills itself from, if any (`domain/links.ts`). */
  link?: HabitLink | null;
  /** The page alone has reached the goal today — Undo cannot take that back. */
  linkDone?: boolean;
  /** Opens the linked page (or, for the journal, today's entry). */
  onOpenLink?: () => void;
};

/**
 * A habit is a photograph you either earned or did not.
 *
 * The image is always there — it is the habit's identity, not a reward — but it is held
 * back while the goal is open: dimmed and desaturated, with the numbers over it.
 * Finishing gives the photograph back in full and presses a stamp across the card.
 *
 * Every piece of that transition is a spring, so finishing a habit and immediately
 * undoing it does not fight itself; the card picks up from wherever it was.
 *
 * The card does not rise under the pointer — it deepens its shadow instead, in CSS. A
 * Motion `boxShadow` would leave an inline style behind that outlives the hover and
 * overrides the class, which is rule 11's trap wearing a different property.
 */
export function HabitCard({
  habit,
  size = 'sm',
  aspect = '5 / 4',
  weekly = false,
  link = null,
  linkDone = false,
  onOpenLink,
  value,
  max,
  streak,
  celebrating,
  onSetValue,
  onToggle,
  onEdit,
}: HabitCardProps) {
  const { t, num, duration } = useI18n();
  const photo = categoryImage(habit.category);
  const ratio = habit.target > 0 ? value / habit.target : 0;
  const done = value >= habit.target;
  const percent = pct(value, habit.target);

  // Time habits are stored in minutes but never read that way: `1h 30m of 6h`, not
  // `90 of 360 time`. The unit word is dropped because the figure already carries it.
  const timeUnit = isTimeUnit(habit.unit);
  const figure = timeUnit ? duration : num;
  const byPage = done && linkDone && link !== null && onOpenLink !== undefined;
  const journal = link === 'journal' && habit.type === 'check';
  const z = SIZE[size];
  const xs = size === 'xs';

  return (
    <motion.article
      className="group relative overflow-hidden rounded-md bg-ink shadow-card hover:shadow-raise-hover transition-shadow duration-2 ease-out"
      style={{ aspectRatio: aspect }}
      animate={celebrating ? { scale: [1, 0.972, 1] } : {}}
      transition={smooth}
    >
      {photo ? (
        <motion.img
          src={photo}
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover"
          initial={false}
          animate={{
            // Open goals are held back; finishing gives the photograph back in full.
            filter: done ? 'saturate(1.05) brightness(1)' : 'saturate(0.45) brightness(0.7)',
            scale: done ? 1.04 : 1,
          }}
          transition={{ ...smooth, filter: { duration: 0.5 } }}
        />
      ) : null}

      <div
        className="absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            'linear-gradient(to top, rgba(10,11,14,0.92) 0%, rgba(10,11,14,0.62) 38%, rgba(10,11,14,0.18) 66%, rgba(10,11,14,0.06) 100%)',
        }}
      />

      {/* Pressed as a goal is met, not each time the card is drawn: `initial={false}` lets a
          card that arrives already done show its stamp at rest. It was replayed, big to small,
          on every visit to Today, and on a phone every swipe onto it. */}
      <AnimatePresence initial={false}>
        {done ? <Stamp key="stamp" small={xs} /> : null}
      </AnimatePresence>

      {/* Edit stays out of the way until the card is addressed. */}
      <motion.button
        type="button"
        onClick={onEdit}
        aria-label={t('card.edit', { name: habit.name })}
        className="on-dark absolute top-3 right-3 z-20 grid place-items-center w-8 h-8 rounded-full bg-white/12 hover:bg-white/30 text-white/90 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100 tap-pad transition-[background-color,opacity] duration-150 ease-out"
        whileTap={{ scale: 0.92 }}
        transition={snappy}
      >
        <Icon name="more_horiz" className="text-[18px]" />
      </motion.button>

      <div className={`on-dark absolute inset-x-0 bottom-0 z-10 ${z.pad}`}>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className={`font-sans ${z.title} text-white truncate`}>{habit.name}</h3>
          {/* The right of the title: the streak, and nothing else. The page a linked habit
              fills from used to sit here as a tag, and ran into the stamp; the button
              ("Open Study") says it once the page has done the work. */}
          <span className="ml-auto shrink-0 flex items-baseline gap-3">
            <AnimatePresence initial={false}>
              {streak > 0 ? (
                <motion.span
                  className="font-ui text-label uppercase text-white/60 flex items-center gap-1"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={snappy}
                  title={t(weekly ? 'card.streakWeeks' : 'card.streakDays', { n: streak })}
                >
                  <Icon name="local_fire_department" className="text-[13px] fill-icon" />
                  {streak}
                  {weekly ? t('card.weekMark') : ''}
                </motion.span>
              ) : null}
            </AnimatePresence>
          </span>
        </div>

        <p className="mt-1.5 flex items-baseline gap-1.5 min-h-[30px]">
          {habit.type === 'check' ? (
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={done ? 'done' : 'not'}
                className={`font-display ${z.check} text-white`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={snappy}
              >
                {done ? t('card.doneToday') : t('card.notYet')}
              </motion.span>
            </AnimatePresence>
          ) : (
            <>
              <span className={`figure ${z.figure} text-white`}>
                {/* Counts at the habit's own precision, so pages go 10 → 11 rather than
                    drifting through 10.1, 10.2 on the way. */}
                <AnimatedNumber value={value} step={habit.step} format={figure} />
              </span>
              <span className="min-w-0 truncate font-ui text-meta text-white/65">
                {t('card.of', { target: figure(habit.target) })}
                {timeUnit ? '' : ` ${habit.unit}`}
              </span>
              <AnimatePresence initial={false}>
                {done || xs ? null : (
                  <motion.span
                    className="ml-auto font-ui text-label uppercase text-white/65"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={snappy}
                  >
                    {percent}%
                  </motion.span>
                )}
              </AnimatePresence>
            </>
          )}
        </p>

        {habit.type === 'count' ? (
          <div
            className="mt-2.5 h-[3px] rounded-sm overflow-hidden"
            style={{ background: 'rgba(255,255,255,0.22)' }}
          >
            <motion.div
              className="h-full rounded-sm"
              initial={false}
              animate={{ width: `${percent}%`, backgroundColor: scaleColor(ratio) }}
              transition={smooth}
              role="progressbar"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t('card.progress', { name: habit.name })}
            />
          </div>
        ) : null}

        {/* The footer swaps between the stepper and Undo; crossfading keeps the card
            from changing height under the pointer. */}
        <div className={`${xs ? 'mt-3' : 'mt-4'} min-h-[40px]`}>
          <AnimatePresence mode="wait" initial={false}>
            {done || habit.type === 'check' ? (
              // The key carries `done`, so finishing actually swaps the button rather
              // than relabelling one that stays mounted. Hover is a CSS class, not a
              // Motion `backgroundColor`: animating colour leaves an inline style behind
              // that outlives the hover and overrides whatever class comes next — which
              // is why a freshly completed card used to keep a solid white bar.
              // A goal a page reached cannot be undone from here — the workout or the
              // focus time is still there — so the button opens that page instead.
              <motion.button
                key={byPage ? 'open' : done ? 'undo' : 'mark'}
                type="button"
                onClick={byPage ? onOpenLink : onToggle}
                className={`w-full h-10 rounded font-ui text-button flex items-center justify-center gap-1.5 transition-colors duration-150 ease-out ${
                  done
                    ? 'bg-white/15 text-white hover:bg-white/25'
                    : 'bg-white text-on-white hover:bg-white/90'
                }`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                whileTap={{ scale: 0.97 }}
                transition={snappy}
              >
                <Icon
                  name={
                    byPage
                      ? 'arrow_forward'
                      : done
                        ? 'undo'
                        : journal
                          ? 'edit_note'
                            ? 'play_arrow'
                            : 'check'
                  }
                  className="text-[17px]"
                />
                {byPage && link
                  ? t('card.open', { page: t(`link.${link}`) })
                  : done
                    ? t('card.undo')
                    : journal
                      ? t('card.writeJournal')
                        : t('card.markDone')}
              </motion.button>
            ) : (
              <motion.div
                key="stepper"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={snappy}
              >
                <Stepper
                  tone="dark"
                  label={habit.name}
                  value={value}
                  step={habit.step}
                  // Half a phone's width has no room for the unit beside the figure; the
                  // line above already says it.
                  unit={timeUnit || xs ? undefined : habit.unit}
                  format={timeUnit ? duration : undefined}
                  editUnit={timeUnit ? t('common.min') : undefined}
                  max={max}
                  onChange={onSetValue}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.article>
  );
}

/**
 * The stamp. Pressed rather than faded: it arrives from above the surface, overshoots on
 * a loose spring, and settles a few degrees off square, the way a real one never lands
 * straight.
 */
function Stamp({ small = false }: { small?: boolean }) {
  const { t, shortDate } = useI18n();
  // On a half-width card the stamp is two thirds the size, and top left: the edit button
  // is always shown at the top right where there is no hover.
  const d = small ? 72 : 108;
  return (
    <motion.div
      className="absolute z-10 pointer-events-none"
      style={small ? { top: '6%', left: '8%' } : { top: '11%', right: '10%' }}
      aria-hidden="true"
      initial={{ opacity: 0, scale: 1.9, rotate: -18 }}
      animate={{ opacity: 1, scale: 1, rotate: -8 }}
      exit={{ opacity: 0, scale: 1.25, transition: { duration: 0.16 } }}
      transition={bouncy}
    >
      <div
        className="grid place-items-center rounded-full"
        style={{
          width: d,
          height: d,
          border: `${small ? 2 : 2.5}px solid rgba(255,255,255,0.92)`,
          boxShadow: `inset 0 0 0 ${small ? 3 : 4}px rgba(255,255,255,0.10)`,
        }}
      >
        <span
          className={`font-ui ${small ? 'text-[7px]' : 'text-[9px]'} tracking-[0.22em] uppercase text-white/80`}
        >
          Aura
        </span>
        <span
          className={`font-display ${small ? 'text-[15px]' : 'text-[22px]'} leading-none tracking-[0.06em] uppercase text-white`}
        >
          {t('stamp.done')}
        </span>
        <span
          className={`font-ui ${small ? 'text-[7px]' : 'text-[9px]'} tracking-[0.16em] uppercase text-white/80`}
        >
          {shortDate(Date.now())}
        </span>
      </div>
    </motion.div>
  );
}
