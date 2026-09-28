import { memo } from 'react';
import { motion } from 'motion/react';
import { Icon } from '../../components/ui/Icon';
import type { View } from '../../app/nav';
import { dkey, pkey, shortDate, today as todayFn } from '../../domain/dates';
import { RATING_LABEL, isEvening, ratingColor, ratingSeries, ratingStats } from '../../domain/days';
import { formatDuration } from '../../domain/duration';
import { focusOn, focusTotal, focusWeek } from '../../domain/focus';
import { num, plural } from '../../domain/format';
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
  burnedOn,
  kcalGoal,
  kcalOn,
  latestWeight,
  weightChange,
  weightSeries,
} from '../../domain/nutrition';
import { scaleColor } from '../../domain/scale';
import { dueOn } from '../../domain/weekly';
import { useDailyPref } from '../../lib/dailyPref';
import { smooth, stagger } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';
import { useHabitLogs } from './useHabitLogs';

const D1 = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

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
  return (
    <section aria-labelledby="overview-title">
      <h2 id="overview-title" className="font-sans text-title-lg text-ink">
        Overview
      </h2>
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        <StudyReport index={2} onOpen={() => onNavigate('study')} />
        <GymReport index={3} onOpen={() => onNavigate('gym')} />
        <BodyReport index={4} onOpen={() => onNavigate('gym')} />
        <MoodReport index={5} onOpen={() => onNavigate('mood')} />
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
        </span>
        <span className="block">
        </span>
      </Foot>
    </Report>
  );
}

  const key = dkey(todayFn());
  // Three rows keep the card the height of its neighbours; the rest are counted below.

  return (
        <>
          <span className="mt-4 block w-full space-y-2.5">
            {shown.map((d) => {
              return (
                <span key={d.id} className="block">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-body-sm text-ink truncate">{d.name}</span>
                    <span className="shrink-0 figure text-num-sm text-ink-2">
                      {num(count)} / {num(d.target)}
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
          <Figure value="None yet" />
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

  return (
    <Report index={index} icon="menu_book" title="Study" onOpen={onOpen}>
      <Figure value={formatDuration(focusOn(focus, dkey(t)))} unit="focused today" />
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
              {D1[i]}
            </span>
          </span>
        ))}
      </span>
      <Foot>
        <span className="block">This week {formatDuration(focusTotal(week))}</span>
        <span className="block truncate">
          {goal
            ? `${goal.name}: ${Math.round(Math.min(1, goalRatio) * 100)}% of today's goal`
            : active
              ? `On: ${active.name} · ${active.subject}`
              : 'No topic on'}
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

  return (
    <Report index={index} icon="fitness_center" title="Gym" onOpen={onOpen}>
      <Figure
        value={
          today.length
            ? today.map((w) => w.name).join(' + ')
            : draft && draft.date === key
              ? draft.name || 'Workout'
              : 'Not yet'
        }
        unit={today.length ? undefined : draft && draft.date === key ? 'in progress' : undefined}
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
              {D1[i]}
            </span>
          </span>
        ))}
      </span>
      <Foot>
        <span className="block">
          {today.length
            ? `${plural(sets, 'set')} · ${num(volume)} kg`
            : planned.size
              ? `Trained ${week.filter((d) => d.trained && planned.has(pkey(d.key).getDay())).length} of ${week.filter((d) => planned.has(pkey(d.key).getDay())).length} planned days`
              : perWeek
                ? `Trained ${week.filter((d) => d.trained).length} of ${perWeek} this week`
                : `Trained ${week.filter((d) => d.trained).length} of 7 days this week`}
        </span>
        <span className="block truncate">
          {next
            ? `Up next: ${next.name}`
            : last
              ? `Last: ${last.name}, ${shortDate(pkey(last.date).getTime())}`
              : 'No workouts yet'}
        </span>
      </Foot>
    </Report>
  );
}

function BodyReport({ index, onOpen }: { index: number; onOpen: () => void }) {
  const meals = useAppStore((s) => s.data.meals);
  const burned = useAppStore((s) => s.data.burned);
  const weights = useAppStore((s) => s.data.weights);
  const eatTarget = useDailyPref((s) => s.pref.eatTarget);
  const t = todayFn();
  const key = dkey(t);
  const eaten = kcalOn(meals, key);
  const out = burnedOn(burned, key);
  const { filled } = kcalGoal(eaten, eatTarget);
  const series = weightSeries(weights, t, 30);
  const weight = latestWeight(series);
  const change = weightChange(series);

  return (
    <Report index={index} icon="local_dining" title="Calories and weight" onOpen={onOpen}>
      {/* What was eaten leads, its bar filling toward the eating goal; the burn is a small
          line under it. It used to net the two and read "1,000 over 2,400". */}
      <Figure value={num(eaten)} unit="kcal eaten" />
      <span className="mt-4 block w-full h-[5px] rounded-sm bg-surface-sunken overflow-hidden">
        <motion.span
          className="block h-full rounded-sm bg-ink"
          initial={{ width: 0 }}
          animate={{ width: `${filled * 100}%` }}
          transition={smooth}
        />
      </span>
      <span className="mt-2 block font-ui text-meta text-ink-3">{num(out)} kcal burned</span>
      <Foot>
        {weight ? (
          <>
            Weight <span className="text-ink-2">{weight.kg.toFixed(1)} kg</span>
            {change !== undefined && Math.abs(change) >= 0.05
              ? ` · ${change > 0 ? '+' : '−'}${Math.abs(change).toFixed(1)} kg in 30 days`
              : ''}
          </>
        ) : (
          'No weight logged'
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

  return (
    <Report index={index} icon="mood" title="Mood" onOpen={onOpen}>
      <Figure
        value={stats.average !== undefined ? num(stats.average) : '—'}
        unit={stats.average !== undefined ? 'average, last 7 days' : 'no days rated this week'}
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
              title={`${shortDate(d.date.getTime())} · ${d.rating ? RATING_LABEL[d.rating] : 'not rated'}`}
            >
              {d.rating ?? ''}
            </span>
            <span className={`font-ui text-label ${d.current ? 'text-ink' : 'text-ink-3'}`}>
              {D1[(d.date.getDay() + 6) % 7]}
            </span>
          </span>
        ))}
      </span>
      <Foot>
        {todayEntry
          ? `Today: ${RATING_LABEL[todayEntry.rating]}`
          : isEvening(new Date())
            ? 'Today is open — close it with a rating.'
            : 'Today closes from 20:00.'}
      </Foot>
    </Report>
  );
}

/**
 * Memoised like the other sections: it must not re-render when a sheet opens. Each report
 * reads the store itself, so its own figures still move.
 */
export const Overview = memo(OverviewInner);
