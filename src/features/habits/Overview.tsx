import { memo } from 'react';
import { motion } from 'motion/react';
import { Icon } from '../../components/ui/Icon';
import type { View } from '../../app/nav';
import { cycleNow, predictedDays } from '../../domain/cycle';
import { WEEK, addDays, dkey, pkey, today as todayFn } from '../../domain/dates';
import { isEvening, ratingColor, ratingSeries, ratingStats } from '../../domain/days';
import { focusOn, focusTotal, focusWeek } from '../../domain/focus';
import { habitValue } from '../../domain/habits';
import { habitsLinkedTo, plannedPerWeek, plannedWeekdays } from '../../domain/links';
import {
  lastWorkout,
  liftsOf,
  nextProgram,
  trainingWeek,
  workoutSets,
  workoutVolume,
  workoutsOn,
} from '../../domain/gym';
import {
  kcalGoal,
  latestWeight,
  mealsOn,
  totalsOf,
  weightChange,
  weightSeries,
} from '../../domain/nutrition';
import { scaleColor } from '../../domain/scale';
import { stepsAverage, stepsGoal, stepsOn, stepsWeek } from '../../domain/steps';
import { dueOn } from '../../domain/weekly';
import { smooth, stagger } from '../../lib/motion';
import { useI18n } from '../../i18n';
import { useAppStore } from '../../store/useAppStore';
import { useHabitLogs } from './useHabitLogs';

/**
 * The rest of the day, one card per page, under the habits.
 *
 * Each is a short report — today's figure, the week behind it, one line of what is next —
 * and the whole card opens its page. Nothing here is edited: the pages do the work, Today
 * only says where things stand.
 *
 * toward a count, and the mood squares wear the rating's colours with the number in them;
 */
function OverviewInner({ onNavigate }: { onNavigate: (view: View) => void }) {
  const sections = useAppStore((s) => s.data.sections);
  // One card per page in use; steps live on Gym, so they go with it.
  const cards = [
    sections.study &&
      ((i: number) => <StudyReport key="study" index={i} onOpen={() => onNavigate('study')} />),
    sections.gym &&
      ((i: number) => <GymReport key="gym" index={i} onOpen={() => onNavigate('gym')} />),
    sections.gym &&
      ((i: number) => <StepsReport key="steps" index={i} onOpen={() => onNavigate('gym')} />),
    sections.calories &&
      ((i: number) => (
        <CaloriesReport key="calories" index={i} onOpen={() => onNavigate('calories')} />
      )),
    sections.mood &&
      ((i: number) => <MoodReport key="mood" index={i} onOpen={() => onNavigate('mood')} />),
    sections.cycle &&
      ((i: number) => <CycleReport key="cycle" index={i} onOpen={() => onNavigate('cycle')} />),
  ].filter((c): c is (i: number) => React.ReactElement => Boolean(c));
  const tx = useI18n();
  if (!cards.length) return null;
  return (
    <section aria-labelledby="overview-title">
      <h2 id="overview-title" className="font-sans text-title-lg text-ink">
        {tx.t('overview.title')}
      </h2>
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {cards.map((card, i) => card(i))}
      </div>
    </section>
  );
}

/**
 * One report card. The whole card is the button — a small arrow in a corner is a 24px
 * target on a 300px surface — and its text is its accessible name, so a screen reader
 */
function Report({
  index,
  icon,
  title,
  onOpen,
  children,
}: {
  index: number;
  icon: string;
  title: string;
  onOpen: () => void;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      className="pressable group text-left rounded-md bg-surface shadow-card hover:shadow-raise-hover p-6 md:p-7 flex flex-col min-w-0"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={stagger(index, 0.045)}
    >
      <span className="flex items-center gap-2.5 w-full">
        <Icon name={icon} className="text-[19px] text-ink-3" />
        <span className="font-sans text-title-md text-ink">{title}</span>
        <Icon
          name="arrow_forward"
          className="ml-auto text-[18px] text-ink-4 group-hover:text-ink transition-colors duration-1"
        />
      </span>
      {children}
    </motion.button>
  );
}

/** The big figure every report leads with, and the word or unit after it. */
function Figure({ value, unit }: { value: string; unit?: string }) {
  return (
    <span className="mt-4 flex items-baseline gap-2 min-w-0">
      <span className="figure text-num-xl text-ink truncate">{value}</span>
      {unit ? <span className="font-ui text-meta text-ink-3 shrink-0">{unit}</span> : null}
    </span>
  );
}

/** The report's closing lines, pinned to the bottom so the cards in a row line up. */
function Foot({ children }: { children: React.ReactNode }) {
  return <span className="mt-auto pt-4 block text-meta text-ink-3 space-y-0.5">{children}</span>;
}

  const key = dkey(day);
  const extras = extrasOn(extraMap, key);
  const tx = useI18n();

  return (
      <span className="mt-4 grid grid-cols-5 gap-1.5 w-full">
          <span key={p} className="min-w-0">
            <span
              className={`block h-1.5 rounded-full ${marked.has(p) ? 'bg-ink' : 'bg-surface-sunken'}`}
            />
            <span
              className={`mt-1.5 block truncate font-ui text-meta ${
                marked.has(p) ? 'text-ink' : 'text-ink-3'
              }`}
            >
            </span>
          </span>
        ))}
      </span>
      <Foot>
        <span className="block">
          {next
                time: clockAt(next.at),
              })
        </span>
        <span className="block">
          {extras.length ? tx.tn('count.extra', extras.length) : tx.t('overview.noExtras')}
        </span>
      </Foot>
    </Report>
  );
}

  const key = dkey(todayFn());
  // Three rows keep the card the height of its neighbours; the rest are counted below.
  const tx = useI18n();

  return (
    <Report
      index={index}
      icon="radio_button_checked"
      onOpen={onOpen}
    >
        <>
          <Figure
            unit={tx.t('overview.complete')}
          />
          <span className="mt-4 block w-full space-y-2.5">
            {shown.map((d) => {
              return (
                <span key={d.id} className="block">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-body-sm text-ink truncate">{d.name}</span>
                    <span className="shrink-0 figure text-num-sm text-ink-2">
                      {tx.num(count)} / {tx.num(d.target)}
                    </span>
                  </span>
                  <span className="mt-1 block h-1 rounded-full bg-surface-sunken overflow-hidden">
                    <motion.span
                      className="block h-full rounded-full"
                      style={{ backgroundColor: scaleColor(ratio) }}
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(1, ratio) * 100}%` }}
                      transition={smooth}
                    />
                  </span>
                </span>
              );
            })}
          </span>
          <Foot>
          </Foot>
        </>
      ) : (
        <>
        </>
      )}
    </Report>
  );
}

function StudyReport({ index, onOpen }: { index: number; onOpen: () => void }) {
  const focus = useAppStore((s) => s.data.focus);
  const topics = useAppStore((s) => s.data.topics);
  const activeId = useAppStore((s) => s.data.activeTopic);
  const t = todayFn();
  const week = focusWeek(focus, t);
  const peak = Math.max(60, ...week.map((d) => d.minutes));
  const active = topics.find((x) => x.id === activeId);
  // The first study habit due today, if any — its goal is the line that matters most here.
  const habits = useAppStore((s) => s.data.habits);
  const logs = useHabitLogs();
  const goal = habitsLinkedTo(habits, 'focus').find((h) => dueOn(logs, h, t));
  const goalRatio = goal && goal.target > 0 ? habitValue(logs, goal, dkey(t)) / goal.target : 0;
  const tx = useI18n();

  return (
    <Report index={index} icon="menu_book" title={tx.t('overview.study')} onOpen={onOpen}>
      <Figure value={tx.duration(focusOn(focus, dkey(t)))} unit={tx.t('overview.focusedToday')} />
      {/* The week as seven bars, Monday first. Ink, not the ramp: focus time is a total. */}
      <span className="mt-4 grid grid-cols-7 gap-1.5 w-full" aria-hidden="true">
        {week.map((d, i) => (
          <span key={d.key} className="flex flex-col items-center gap-1">
            <span className="relative block w-full h-10 rounded-sm bg-surface-sunken overflow-hidden">
              <motion.span
                className={`absolute inset-x-0 bottom-0 block ${d.current ? 'bg-ink' : 'bg-ink-3'}`}
                initial={{ height: 0 }}
                animate={{ height: `${(d.minutes / peak) * 100}%` }}
                transition={smooth}
              />
            </span>
            <span className={`font-ui text-label ${d.current ? 'text-ink' : 'text-ink-3'}`}>
              {tx.day(WEEK[i], 'min')}
            </span>
          </span>
        ))}
      </span>
      <Foot>
        <span className="block">
          {tx.t('overview.thisWeek', { time: tx.duration(focusTotal(week)) })}
        </span>
        <span className="block truncate">
          {goal
            ? tx.t('overview.goalPct', {
                name: goal.name,
                pct: String(Math.round(Math.min(1, goalRatio) * 100)),
              })
            : active
              ? tx.t('overview.onTopic', { topic: active.name, subject: active.subject })
              : tx.t('overview.noTopic')}
        </span>
      </Foot>
    </Report>
  );
}

function GymReport({ index, onOpen }: { index: number; onOpen: () => void }) {
  const workouts = useAppStore((s) => s.data.workouts);
  const programs = useAppStore((s) => s.data.programs);
  const draft = useAppStore((s) => s.data.workoutDraft);
  const t = todayFn();
  const key = dkey(t);
  const today = workoutsOn(workouts, key);
  const last = lastWorkout(workouts, key);
  const next = nextProgram(programs, workouts);
  // The open workout counts once it has a set, as it does in the Gym hero and for a gym
  // habit — so this card never says "trained 0" beside a gym habit that is done.
  const live =
    draft && workoutSets(draft) > 0
      ? [...workouts.filter((w) => w.id !== draft.workoutId), { ...draft, id: 'draft', savedAt: 0 }]
      : workouts;
  const week = trainingWeek(liftsOf(live), t);
  const habits = useAppStore((s) => s.data.habits);
  const planned = plannedWeekdays(habits, 'gym');
  const perWeek = plannedPerWeek(habits, 'gym');
  const sets = today.reduce((n, w) => n + workoutSets(w), 0);
  const volume = today.reduce((n, w) => n + workoutVolume(w), 0);
  const tx = useI18n();

  return (
    <Report index={index} icon="fitness_center" title={tx.t('overview.gym')} onOpen={onOpen}>
      <Figure
        value={
          today.length
            ? today.map((w) => w.name).join(' + ')
            : draft && draft.date === key
              ? draft.name || tx.t('overview.workout')
              : tx.t('overview.notYet')
        }
        unit={
          today.length
            ? undefined
            : draft && draft.date === key
              ? tx.t('overview.inProgress')
              : undefined
        }
      />
      {/* The week, Monday first: a filled square for a day trained. */}
      <span className="mt-4 grid grid-cols-7 gap-1.5 w-full">
        {week.map((d, i) => (
          <span key={d.key} className="flex flex-col items-center gap-1">
            <span
              className={`block w-full h-8 rounded-sm ${d.trained ? 'bg-ink' : 'bg-surface-sunken'} ${
                d.key === key ? 'shadow-[inset_0_0_0_1.5px_rgb(var(--c-ink-3))]' : ''
              }`}
            />
            <span className={`font-ui text-label ${d.key === key ? 'text-ink' : 'text-ink-3'}`}>
              {tx.day(WEEK[i], 'min')}
            </span>
          </span>
        ))}
      </span>
      <Foot>
        <span className="block">
          {today.length
            ? tx.t('overview.setsVolume', { sets: tx.tn('count.set', sets), kg: volume })
            : planned.size
              ? tx.t('overview.trainedPlanned', {
                  done: week.filter((d) => d.trained && planned.has(pkey(d.key).getDay())).length,
                  total: week.filter((d) => planned.has(pkey(d.key).getDay())).length,
                })
              : perWeek
                ? tx.t('overview.trainedWeekly', {
                    done: week.filter((d) => d.trained).length,
                    total: perWeek,
                  })
                : tx.t('overview.trainedDays', { done: week.filter((d) => d.trained).length })}
        </span>
        <span className="block truncate">
          {next
            ? tx.t('overview.upNext', { name: next.name })
            : last
              ? tx.t('overview.last', {
                  name: last.name,
                  date: tx.shortDate(pkey(last.date).getTime()),
                })
              : tx.t('overview.noWorkouts')}
        </span>
      </Foot>
    </Report>
  );
}

/** Steps today against the walk's goal, if a habit gives one, and the week behind them. */
function StepsReport({ index, onOpen }: { index: number; onOpen: () => void }) {
  const steps = useAppStore((s) => s.data.steps);
  const habits = useAppStore((s) => s.data.habits);
  const t = todayFn();
  const count = stepsOn(steps, dkey(t));
  const goal = stepsGoal(habits);
  const week = stepsWeek(steps, t);
  const average = stepsAverage(week);
  const top = Math.max(goal ?? 0, ...week.map((d) => d.count), 1);
  const tx = useI18n();

  return (
    <Report index={index} icon="directions_walk" title={tx.t('steps.title')} onOpen={onOpen}>
      <Figure
        value={tx.num(count)}
        unit={goal ? tx.t('steps.ofGoal', { goal: tx.num(goal) }) : tx.t('steps.unit')}
      />
      {/* The week, Monday first: a bar per day, ink — a total, not progress on a goal. */}
      <span className="mt-4 grid grid-cols-7 gap-1.5 w-full">
        {week.map((d, i) => (
          <span key={d.key} className="flex flex-col items-center gap-1">
            <span className="relative block w-full h-8 rounded-sm bg-surface-sunken overflow-hidden">
              <span
                className="absolute inset-x-0 bottom-0 bg-ink"
                style={{ height: `${(d.count / top) * 100}%` }}
              />
            </span>
            <span className={`font-ui text-label ${d.current ? 'text-ink' : 'text-ink-3'}`}>
              {tx.day(WEEK[i], 'min')}
            </span>
          </span>
        ))}
      </span>
      <Foot>{average ? tx.t('steps.average', { n: tx.num(average) }) : tx.t('steps.none')}</Foot>
    </Report>
  );
}

function CaloriesReport({ index, onOpen }: { index: number; onOpen: () => void }) {
  const meals = useAppStore((s) => s.data.meals);
  const weights = useAppStore((s) => s.data.weights);
  const eatTarget = useAppStore((s) => s.data.goals.eat);
  const t = todayFn();
  const key = dkey(t);
  const day = totalsOf(mealsOn(meals, key));
  const eaten = day.kcal;
  const { filled } = kcalGoal(eaten, eatTarget);
  const series = weightSeries(weights, t, 30);
  const weight = latestWeight(series);
  const change = weightChange(series);
  const tx = useI18n();

  return (
    <Report
      index={index}
      icon="local_fire_department"
      title={tx.t('overview.body')}
      onOpen={onOpen}
    >
      {/* What was eaten leads, its bar filling toward the eating goal; the day's grams of
          protein, carbohydrate and fat are a small line under it. Calories burned are no
          longer counted (the owner's call, October 2026). */}
      <Figure value={tx.num(eaten)} unit={tx.t('overview.kcalEaten')} />
      <span className="mt-4 block w-full h-[5px] rounded-sm bg-surface-sunken overflow-hidden">
        <motion.span
          className="block h-full rounded-sm bg-ink"
          initial={{ width: 0 }}
          animate={{ width: `${filled * 100}%` }}
          transition={smooth}
        />
      </span>
      <span className="mt-2 block font-ui text-meta text-ink-3">
        {/* Grams only when some are known: a day of quick adds read "P 0 g", untrue. */}
        {day.protein || day.carbs || day.fat
          ? tx.t('calories.macroShort', {
              p: tx.num(Math.round(day.protein)),
              c: tx.num(Math.round(day.carbs)),
              f: tx.num(Math.round(day.fat)),
            })
          : tx.t('calories.goalLine', { n: tx.num(eatTarget) })}
      </span>
      <Foot>
        {weight ? (
          <>
            {tx.t('overview.weight')}{' '}
            <span className="text-ink-2">{tx.fixed(weight.kg, 1)} kg</span>
            {change !== undefined && Math.abs(change) >= 0.05
              ? tx.t('overview.weightChange', {
                  change: `${change > 0 ? '+' : '−'}${tx.fixed(Math.abs(change), 1)}`,
                })
              : ''}
          </>
        ) : (
          tx.t('overview.noWeight')
        )}
      </Foot>
    </Report>
  );
}

function MoodReport({ index, onOpen }: { index: number; onOpen: () => void }) {
  const days = useAppStore((s) => s.data.days);
  const t = todayFn();
  const series = ratingSeries(days, t, 7);
  const stats = ratingStats(series);
  const todayEntry = days[dkey(t)];
  const tx = useI18n();

  return (
    <Report index={index} icon="mood" title={tx.t('overview.mood')} onOpen={onOpen}>
      <Figure
        value={stats.average !== undefined ? tx.num(stats.average) : '–'}
        unit={stats.average !== undefined ? tx.t('overview.avg7') : tx.t('overview.noneRated')}
      />
      {/* The week, oldest first: each day in its rating's colour, with the number in it so
          the colour is never the only thing saying how the day went. The number is white on
          every colour, at the owner's request, with the same soft shadow as `RatingPicker`
          — it is what keeps white legible on the orange and the yellow. */}
      <span className="mt-4 grid grid-cols-7 gap-1.5 w-full">
        {series.map((d) => (
          <span key={d.key} className="flex flex-col items-center gap-1 min-w-0">
            <span
              className="grid place-items-center w-full h-8 rounded-sm figure text-num-sm"
              style={
                d.rating
                  ? {
                      backgroundColor: ratingColor(d.rating),
                      color: '#ffffff',
                      textShadow: '0 1px 2px rgba(0,0,0,0.45)',
                    }
                  : { boxShadow: 'inset 0 0 0 1px rgb(var(--c-ink) / 0.14)' }
              }
              title={`${tx.shortDate(d.date.getTime())} · ${d.rating ? tx.t(`rating.${d.rating}`) : tx.t('overview.notRated')}`}
            >
              {d.rating ?? ''}
            </span>
            <span className={`font-ui text-label ${d.current ? 'text-ink' : 'text-ink-3'}`}>
              {tx.day(d.date.getDay(), 'min')}
            </span>
          </span>
        ))}
      </span>
      <Foot>
        {todayEntry
          ? tx.t('overview.todayRated', { rating: tx.t(`rating.${todayEntry.rating}`) })
          : isEvening(new Date())
            ? tx.t('overview.todayOpen')
            : tx.t('overview.closesAt')}
      </Foot>
    </Report>
  );
}

/**
 * The cycle: the day of it (or of the period), the week around today as the calendar draws
 * it — ink for flow, a dashed outline for what is expected — and when the next is due.
 */
function CycleReport({ index, onOpen }: { index: number; onOpen: () => void }) {
  const log = useAppStore((s) => s.data.cycle);
  const tx = useI18n();
  const t = todayFn();
  const now = cycleNow(log, t);
  const expected = predictedDays(log, t);
  // Three days back, today, three ahead: unlike a week of effort, a cycle is read forward.
  const week = Array.from({ length: 7 }, (_, i) => addDays(t, i - 3));

  return (
    <Report index={index} icon="water_drop" title={tx.t('nav.cycle')} onOpen={onOpen}>
      <Figure
        value={now ? tx.num(now.periodDay ?? now.day) : '–'}
        unit={
          !now
            ? tx.t('overview.cycleNone')
            : now.periodDay !== null
              ? tx.t('overview.periodDay')
              : tx.t('overview.cycleDay')
        }
      />
      <span className="mt-4 grid grid-cols-7 gap-1.5 w-full">
        {week.map((d) => {
          const k = dkey(d);
          const flow = log[k]?.flow ?? 0;
          return (
            <span key={k} className="flex flex-col items-center gap-1 min-w-0">
              <span
                className={`grid place-items-center w-full h-8 rounded-sm ${
                  flow < 2 && expected.has(k) ? 'border border-dashed border-ink-3' : ''
                }`}
                style={
                  flow >= 2
                    ? {
                        backgroundColor: `rgb(var(--c-ink) / ${flow === 2 ? 0.3 : flow === 3 ? 0.6 : 0.9})`,
                      }
                    : flow === 1 || !expected.has(k)
                      ? { boxShadow: 'inset 0 0 0 1px rgb(var(--c-ink) / 0.14)' }
                      : undefined
                }
                title={`${tx.shortDate(d.getTime())}${flow ? ` · ${tx.t(`flow.${flow}`)}` : ''}`}
              >
                {flow === 1 ? <span className="w-1.5 h-1.5 rounded-full bg-ink" /> : null}
              </span>
              <span className={`font-ui text-label ${k === dkey(t) ? 'text-ink' : 'text-ink-3'}`}>
                {tx.day(d.getDay(), 'min')}
              </span>
            </span>
          );
        })}
      </span>
      <Foot>
        {/* Weeks past due, the log has most likely stopped: ask for it rather than count. */}
        {!now || now.late > 30
          ? tx.t('overview.cycleLog')
          : now.late > 0
            ? tx.tn('overview.cycleLate', now.late)
            : now.until === 0
              ? tx.t('overview.cycleDue')
              : tx.tn('overview.cycleNext', now.until)}
      </Foot>
    </Report>
  );
}

/**
 * Memoised like the other sections: it must not re-render when a sheet opens. Each report
 * reads the store itself, so its own figures still move.
 */
export const Overview = memo(OverviewInner);
