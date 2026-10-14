import { memo, useEffect, useMemo } from 'react';
import { motion } from 'motion/react';
import { categoryImage } from '../../assets/backgrounds';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { WEEK, addDays, dkey, pkey, today as todayFn } from '../../domain/dates';
import { weekStart } from '../../domain/focus';
import {
  kgLabel,
  latestBest,
  liftsOf,
  newBests,
  trainedDays,
  trainingWeek,
  weekPlan,
  workoutsOn,
} from '../../domain/gym';
import { habitsLinkedTo, plannedPerWeek, plannedWeekdays } from '../../domain/links';
import { latestWeight, weightSeries } from '../../domain/nutrition';
import type { Workout } from '../../domain/types';
import { useI18n } from '../../i18n';
import { smooth } from '../../lib/motion';
import { usePageActive } from '../../app/pageActive';
import { usePhone } from '../../lib/usePhone';
import { useAppStore } from '../../store/useAppStore';
import { BodyMap } from './BodyMap';
import { Progress } from './Progress';
import { StepsCard } from './StepsCard';
import { WeightCard } from './WeightCard';
import { WorkoutCard } from './Workout';

/**
 * The page re-renders with every change to the open workout (each set logged, and starting
 * one), since the hero counts it. These do not read it, so they are memoised: Progress
 * redrew its chart on every set, and with the weight and steps cards it was much of the
 * stall when a new workout opened together with the exercise sheet.
 */
const ProgressCard = memo(Progress);
const Weight = memo(WeightCard);
const Steps = memo(StepsCard);

/**
 * Each section rises in after the one above it. The page used to arrive all at once — a
 * dark page of four cards appearing on one frame read as a cut, not an arrival.
 */
const rise = (i: number) => ({
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
  transition: { ...smooth, delay: i * 0.07 },
});

/**
 * The Gym.
 *
 * Top to bottom, each across the full width: today's workout — entered, then saved — and
 * the progress the saved ones add up to, then the body: weight and steps. The hero also
 * carries the body map — which muscles the training worked (`BodyMap`). Calories moved to
 * a page of their own. Plain type throughout.
 *
 * It follows the light or dark mode like every other page — it used to be night-dark in
 * both, and the owner wanted it to switch. The hero is a photograph under a dark scrim, so
 * it reads the same in either. Still no hue — progress on a lift is a signed number, not a
 * green one.
 */
function GymPageInner() {
  const workouts = useAppStore((s) => s.data.workouts);
  const draft = useAppStore((s) => s.data.workoutDraft);
  const programs = useAppStore((s) => s.data.programs);
  const exercises = useAppStore((s) => s.data.exercises);
  const weights = useAppStore((s) => s.data.weights);
  const habits = useAppStore((s) => s.data.habits);
  const sex = useAppStore((s) => s.data.profile.sex);

  const tx = useI18n();
  const phone = usePhone();
  const t = todayFn();
  const key = dkey(t);

  // Leaving the page lets go of what was being done on it (the owner's call, October 2026):
  // an edit to a saved workout is dropped, the saved one stays as it was, and a new workout
  // with no sets in it is discarded. A new workout with sets logged is kept, so nothing typed
  // at the gym is lost to a change of tab. Read from the store as the page goes, not from
  // this render. "Goes" is when it stops being the page on screen (`usePageActive`): on a
  // phone it stays built beside the next page, for a swipe back.
  const active = usePageActive();
  useEffect(() => {
    if (!active) return;
    return () => {
      const s = useAppStore.getState();
      const open = s.data.workoutDraft;
      if (open && (open.workoutId !== null || !open.exercises.some((e) => e.sets.length))) {
        s.discardDraft();
      }
    };
  }, [active]);
  // Progress reads saved workouts only. The hero also counts the one being entered, so
  // its figures move as sets are logged — an open edit stands in for the workout it edits.
  const lifts = useMemo(() => liftsOf(workouts), [workouts]);
  const live = useMemo(() => {
    if (!draft) return lifts;
    const open: Workout = { ...draft, id: 'draft', savedAt: Number.MAX_SAFE_INTEGER };
    return liftsOf([...workouts.filter((w) => w.id !== draft.workoutId), open]);
  }, [lifts, workouts, draft]);
  const title =
    draft && draft.date === key
      ? draft.name.trim() || tx.t('overview.workout')
      : workoutsOn(workouts, key)
          .map((w) => w.name)
          .join(' + ') || tx.t('overview.workout');

  const week = trainingWeek(live, t);
  // A gym habit's days are the plan: "4 days a week" reads as 4, not 7, and the days it
  // falls on are marked in the week. A weekly gym habit plans a number, not which days.
  const planned = plannedWeekdays(habits, 'gym');
  const perWeek = plannedPerWeek(habits, 'gym');
  const plan = weekPlan(week, planned, perWeek);
  // Where the "of 3" comes from, said in the label: the habit that plans it. Without it the
  // owner could not tell what the 3 was ("I never said I would go three times").
  const linked = habitsLinkedTo(habits, 'gym');
  const planHabit = planned.size
    ? linked.find((h) => !h.perWeek)
    : linked.find((h) => h.perWeek === perWeek);
  // The lifts that went heavier than ever this week, and the latest one that ever did.
  const bests = useMemo(() => newBests(live, dkey(weekStart(pkey(key)))), [live, key]);
  const best = useMemo(() => latestBest(live), [live]);
  // Days trained this month, against last month: consistency, which a count of weeks in a
  // row on plan was meant to say and did not (it read 0 for weeks).
  const monthStart = new Date(t.getFullYear(), t.getMonth(), 1);
  const thisMonth = trainedDays(live, dkey(monthStart), key);
  const lastMonth = trainedDays(
    live,
    dkey(new Date(t.getFullYear(), t.getMonth() - 1, 1)),
    dkey(addDays(monthStart, -1)),
  );
  const nameOf = (id: string) => exercises.find((e) => e.id === id)?.name ?? id;
  const whenWord = (k: string) =>
    k === key
      ? tx.t('gym.todayWord')
      : k === dkey(addDays(t, -1))
        ? tx.t('gym.yesterdayWord')
        : tx.shortDate(pkey(k).getTime());
  // What each day of the week was, for the strip: the workouts' names.
  const dayTitles = useMemo(() => {
    const out: Record<string, string[]> = {};
    for (const w of workouts)
      if (!draft || w.id !== draft.workoutId) (out[w.date] ??= []).push(w.name);
    if (draft && draft.exercises.some((e) => e.sets.length))
      (out[draft.date] ??= []).push(draft.name);
    return out;
  }, [workouts, draft]);
  const weight = latestWeight(weightSeries(weights, t, 60));
  const hero = categoryImage('strength');

  return (
    <>
      <motion.section
        {...rise(0)}
        className="on-dark relative isolate overflow-hidden rounded-lg px-6 md:px-9 py-7 md:py-8"
        aria-label={tx.t('nav.gym')}
      >
        {hero ? (
          <img
            src={hero}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 -z-10 w-full h-full object-cover"
            style={{ filter: 'grayscale(1) brightness(0.7)' }}
          />
        ) : null}
        <div
          className="absolute inset-0 -z-10"
          aria-hidden="true"
          style={{
            background:
              'linear-gradient(90deg, rgba(10,10,9,0.92) 0%, rgba(10,10,9,0.84) 55%, rgba(10,10,9,0.8) 100%)',
          }}
        />

        {/* The week on the left, the muscles the training worked on the right (one fixed
            width, so logging a set never moves it); under it on a narrower window. */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-10 lg:items-center">
          <div className="min-w-0">
            <p className="font-ui text-label uppercase text-white/70">
              {tx.t('gym.eyebrow', { date: tx.longDate(t) })}
            </p>
            <h1 className="mt-2 font-display text-display text-white">{title}</h1>

            <div className="mt-7 flex flex-wrap gap-x-10 gap-y-6">
              {/* The week against the plan. The line under the strip ("3 more days to go")
                  was removed at the owner's request. On a phone the strip spans the hero, as
                  the body map under it does, so the two share both edges. */}
              <div className={phone ? 'w-full' : 'min-w-0'}>
                <p className="font-ui text-label uppercase text-white/70">
                  {plan.total === null || !planHabit
                    ? tx.tn('gym.trainedDays', plan.done)
                    : tx.t(planned.size ? 'gym.planDays' : 'gym.planWeekly', {
                        habit: planHabit.name,
                        done: plan.done,
                        total: plan.total,
                      })}
                </p>
                <div className={phone ? 'mt-2.5 grid grid-cols-7 gap-2' : 'mt-2 flex gap-1.5'}>
                  {week.map((d, i) => {
                    const onPlan = planned.size > 0 && planned.has(pkey(d.key).getDay());
                    const names = dayTitles[d.key]?.join(' + ');
                    return (
                      <span key={d.key} className="flex flex-col items-center gap-1">
                        <span
                          title={names ?? (onPlan ? tx.t('gym.planned') : undefined)}
                          className={`${phone ? 'w-full h-8 rounded' : 'w-6 h-6 rounded-sm'} ${
                            d.trained
                              ? 'bg-white'
                              : onPlan
                                ? 'bg-white/15 shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.55)]'
                                : planned.size
                                  ? 'bg-white/[0.06]'
                                  : 'bg-white/15'
                          } ${
                            d.key === key && !d.trained && !onPlan
                              ? 'shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.7)]'
                              : ''
                          }`}
                        />
                        <span
                          className={`font-ui text-label ${onPlan || !planned.size ? 'text-white/70' : 'text-white/55'}`}
                        >
                          {tx.day(WEEK[i], 'min')}
                        </span>
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* On a phone the hero is the week and the body map alone (the owner, October
                  2026); the figures below are the wider window's. */}
              {phone ? null : (
                <>
                  {/* How many lifts went heavier than ever this week, the open workout included,
                  and which. */}
                  <HeroStat
                    label={tx.t('gym.bests')}
                    note={
                      bests.length
                        ? bests
                            .slice(0, 2)
                            .map((b) => `${nameOf(b.exerciseId)} ${kgLabel(b.kg)}`)
                            .concat(
                              bests.length > 2 ? [tx.t('gym.more', { n: bests.length - 2 })] : [],
                            )
                            .join(' · ')
                        : tx.t('gym.bestsNone')
                    }
                  >
                    <AnimatedNumber value={bests.length} step={1} format={(v) => tx.num(v)} />
                  </HeroStat>

                  {/* The latest time a lift went heavier than ever: the weight, the lift, when.
                  Not shown until there is one; "– None yet" was removed at the owner's word. */}
                  {best ? (
                    <HeroStat
                      label={tx.t('gym.latestBest')}
                      note={`${nameOf(best.exerciseId)} · ${whenWord(best.key)}`}
                    >
                      {kgLabel(best.kg)}
                    </HeroStat>
                  ) : null}

                  {/* Days trained this month, against last month. */}
                  <HeroStat label={tx.t('gym.thisMonth')} note={tx.tn('gym.lastMonth', lastMonth)}>
                    <AnimatedNumber
                      value={thisMonth}
                      step={1}
                      format={(v) => tx.tn('count.day', v)}
                    />
                  </HeroStat>
                </>
              )}
            </div>
            {weight && !phone ? (
              <p className="mt-5 font-ui text-meta text-white/70">
                {tx.t('gym.bodyWeight')}{' '}
                <span className="text-white">{tx.fixed(weight.kg, 1)} kg</span>
              </p>
            ) : null}
          </div>
          <BodyMap lifts={live} exercises={exercises} female={sex === 'female'} />
        </div>
      </motion.section>

      <motion.div {...rise(1)}>
        <WorkoutCard workouts={workouts} programs={programs} exercises={exercises} lifts={lifts} />
      </motion.div>

      <motion.div {...rise(2)}>
        <ProgressCard lifts={lifts} exercises={exercises} />
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <motion.div {...rise(3)} className="grid">
          <Weight />
        </motion.div>
        <motion.div {...rise(3.6)} className="grid">
          <Steps />
        </motion.div>
      </div>
    </>
  );
}

/** A figure in the hero: its label, the number, and a line on what it means. */
function HeroStat({
  label,
  note,
  children,
}: {
  label: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0 max-w-[220px]">
      <p className="font-ui text-label uppercase text-white/70">{label}</p>
      <p className="mt-1 figure text-num-lg text-white">{children}</p>
      <p className="mt-1 font-ui text-meta text-white/75">{note}</p>
    </div>
  );
}

export const GymPage = memo(GymPageInner);
