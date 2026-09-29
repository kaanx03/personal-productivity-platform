import { memo, useMemo } from 'react';
import { motion } from 'motion/react';
import { categoryImage } from '../../assets/backgrounds';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { WEEK, dkey, pkey, today as todayFn } from '../../domain/dates';
import {
  liftsOf,
  liftsOn,
  setsOf,
  trainingWeek,
  volumeOf,
  weekVolume,
  workoutsOn,
} from '../../domain/gym';
import { plannedPerWeek, plannedWeekdays } from '../../domain/links';
import { latestWeight, weightSeries } from '../../domain/nutrition';
import type { Workout } from '../../domain/types';
import { useI18n } from '../../i18n';
import { smooth } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';
import { NutritionCard } from '../nutrition/NutritionCard';
import { WeightCard } from '../nutrition/WeightCard';
import { Progress } from './Progress';
import { WorkoutCard } from './Workout';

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
 * The Gym, on the night theme.
 *
 * Top to bottom, each across the full width: today's workout — entered, then saved — and
 * the progress the saved ones add up to, then the body numbers. Plain type throughout;
 * the page is dark, not loud.
 *
 * Still the same system underneath: every neutral is inverted by `data-theme="night"`,
 * set by App while this page is open. And still no hue — progress on a lift is a signed
 * number, not a green one.
 */
function GymPageInner() {
  const workouts = useAppStore((s) => s.data.workouts);
  const draft = useAppStore((s) => s.data.workoutDraft);
  const programs = useAppStore((s) => s.data.programs);
  const exercises = useAppStore((s) => s.data.exercises);
  const weights = useAppStore((s) => s.data.weights);
  const habits = useAppStore((s) => s.data.habits);

  const tx = useI18n();
  const t = todayFn();
  const key = dkey(t);
  // Progress reads saved workouts only. The hero also counts the one being entered, so
  // its figures move as sets are logged — an open edit stands in for the workout it edits.
  const lifts = useMemo(() => liftsOf(workouts), [workouts]);
  const live = useMemo(() => {
    if (!draft) return lifts;
    const open: Workout = { ...draft, id: 'draft', savedAt: Number.MAX_SAFE_INTEGER };
    return liftsOf([...workouts.filter((w) => w.id !== draft.workoutId), open]);
  }, [lifts, workouts, draft]);
  const today = liftsOn(live, key);
  const title =
    draft && draft.date === key
      ? draft.name.trim() || tx.t('overview.workout')
      : workoutsOn(workouts, key)
          .map((w) => w.name)
          .join(' + ') || tx.t('overview.workout');

  const week = trainingWeek(live, t);
  const trained = week.filter((d) => d.trained).length;
  // A gym habit's days are the plan: "4 days a week" reads as 4, not 7, and the days it
  // falls on are marked in the week.
  const planned = plannedWeekdays(habits, 'gym');
  // A weekly gym habit plans a number of days, not which ones.
  const perWeek = plannedPerWeek(habits, 'gym');
  const plannedWeek = week.filter((d) => planned.has(pkey(d.key).getDay()));
  const plannedDone = plannedWeek.filter((d) => d.trained).length;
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
              'linear-gradient(90deg, rgba(10,10,9,0.92) 0%, rgba(10,10,9,0.8) 50%, rgba(10,10,9,0.55) 100%)',
          }}
        />

        <p className="font-ui text-label uppercase text-white/70">
          {tx.t('gym.eyebrow', { date: tx.longDate(t) })}
        </p>
        <h1 className="mt-2 font-display text-display text-white">{title}</h1>

        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-5">
          <HeroStat label={tx.t('common.today')}>
            <AnimatedNumber value={setsOf(today)} step={1} format={(v) => tx.tn('count.set', v)} />
          </HeroStat>
          <HeroStat label={tx.t('gym.liftedToday')}>
            <AnimatedNumber value={volumeOf(today)} step={10} format={(v) => `${tx.num(v)} kg`} />
          </HeroStat>
          <HeroStat label={tx.t('week.title')}>{`${tx.num(weekVolume(live, t))} kg`}</HeroStat>
          <div className="min-w-0">
            <p className="font-ui text-label uppercase text-white/70">
              {planned.size
                ? tx.t('overview.trainedPlanned', { done: plannedDone, total: plannedWeek.length })
                : perWeek
                  ? tx.t('overview.trainedWeekly', { done: trained, total: perWeek })
                  : tx.t('gym.trainedDays', { done: trained })}
            </p>
            <div className="mt-2 flex gap-1.5">
              {week.map((d, i) => {
                const plan = planned.size > 0 && planned.has(pkey(d.key).getDay());
                return (
                  <span key={d.key} className="flex flex-col items-center gap-1">
                    <span
                      title={plan ? tx.t('gym.planned') : undefined}
                      className={`w-6 h-6 rounded-sm ${
                        d.trained
                          ? 'bg-white'
                          : plan
                            ? 'bg-white/15 shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.55)]'
                            : planned.size
                              ? 'bg-white/[0.06]'
                              : 'bg-white/15'
                      } ${
                        d.key === key && !d.trained && !plan
                          ? 'shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.7)]'
                          : ''
                      }`}
                    />
                    <span
                      className={`font-ui text-label ${plan || !planned.size ? 'text-white/70' : 'text-white/55'}`}
                    >
                      {tx.day(WEEK[i], 'min')}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        </div>
        {weight ? (
          <p className="mt-5 font-ui text-meta text-white/70">
            {tx.t('gym.bodyWeight')} <span className="text-white">{tx.fixed(weight.kg, 1)} kg</span>
          </p>
        ) : null}
      </motion.section>

      <motion.div {...rise(1)}>
        <WorkoutCard workouts={workouts} programs={programs} exercises={exercises} lifts={lifts} />
      </motion.div>

      <motion.div {...rise(2)}>
        <Progress lifts={lifts} exercises={exercises} />
      </motion.div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <motion.div {...rise(3)} className="grid">
          <WeightCard />
        </motion.div>
        <motion.div {...rise(3.6)} className="grid">
          <NutritionCard />
        </motion.div>
      </div>
    </>
  );
}

function HeroStat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="font-ui text-label uppercase text-white/70">{label}</p>
      <p className="mt-1 figure text-num-lg text-white truncate">{children}</p>
    </div>
  );
}

export const GymPage = memo(GymPageInner);
