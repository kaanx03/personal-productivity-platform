import { memo, useState } from 'react';
import { motion } from 'motion/react';
import { categoryImage } from '../../assets/backgrounds';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { dkey, longDate, today as todayFn } from '../../domain/dates';
import { liftsOn, setsOf, trainingWeek, volumeOf } from '../../domain/gym';
import { num } from '../../domain/format';
import { latestWeight, weightSeries } from '../../domain/nutrition';
import { snappy } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';
import { NutritionCard } from '../nutrition/NutritionCard';
import { WeightCard } from '../nutrition/WeightCard';
import { Progress } from './Progress';
import { FREE, Session } from './Session';

const D1 = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * The Gym. Night-dark, compressed black type, the strength photograph in black and white:
 * the one page allowed to shout.
 *
 * Still the same system underneath — every neutral is inverted by `data-theme="night"`,
 * set by App while this page is open, so the weight and calorie cards are the very same
 * components as anywhere else. And still no hue: progress on a lift is a signed number,
 * not a green one.
 */
function GymPageInner({ onEditProgram }: { onEditProgram: (id: string | null) => void }) {
  const lifts = useAppStore((s) => s.data.lifts);
  const programs = useAppStore((s) => s.data.programs);
  const exercises = useAppStore((s) => s.data.exercises);
  const weights = useAppStore((s) => s.data.weights);

  const t = todayFn();
  const key = dkey(t);
  const today = liftsOn(lifts, key);

  // Open on the program today's lifts belong to, else the first one.
  const [chosen, setChosen] = useState<string | null>(null);
  const guessed =
    programs.find((p) => today.some((l) => p.exerciseIds.includes(l.exerciseId)))?.id ??
    programs[0]?.id ??
    FREE;
  const programId =
    chosen && (chosen === FREE || programs.some((p) => p.id === chosen)) ? chosen : guessed;
  const program = programs.find((p) => p.id === programId);

  const week = trainingWeek(lifts, t);
  const trained = week.filter((d) => d.trained).length;
  const weight = latestWeight(weightSeries(weights, t, 60));
  const hero = categoryImage('strength');

  return (
    <>
      <section
        className="on-dark relative isolate overflow-hidden rounded-lg px-6 md:px-10 pt-8 md:pt-10 pb-7 md:pb-9"
        aria-label="Gym"
      >
        {hero ? (
          <img
            src={hero}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 -z-10 w-full h-full object-cover"
            style={{ filter: 'grayscale(1) contrast(1.15) brightness(0.8)' }}
          />
        ) : null}
        <div
          className="absolute inset-0 -z-10"
          aria-hidden="true"
          style={{
            background:
              'linear-gradient(100deg, rgba(8,8,7,0.94) 0%, rgba(8,8,7,0.78) 45%, rgba(8,8,7,0.45) 100%)',
          }}
        />

        <p className="font-ui text-label uppercase text-white/60">{longDate(t)}</p>
        <motion.h1
          key={program?.name ?? 'train'}
          className="mt-3 font-compressed text-poster uppercase text-white"
          initial={{ opacity: 0, x: -12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={snappy}
        >
          {program ? (
            <>
              {program.name}
              <span className="text-white/35"> day</span>
            </>
          ) : (
            'Train'
          )}
        </motion.h1>

        <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-5 max-w-[860px]">
          <HeroStat label="Volume today">
            <AnimatedNumber value={volumeOf(today)} step={10} format={(v) => `${num(v)} kg`} />
          </HeroStat>
          <HeroStat label="Sets today">
            <AnimatedNumber value={setsOf(today)} step={1} format={num} />
          </HeroStat>
          <HeroStat label="Body weight">{weight ? `${weight.kg.toFixed(1)} kg` : '—'}</HeroStat>
          <div>
            <p className="font-ui text-label uppercase text-white/55">This week · {trained}</p>
            <div
              className="mt-2.5 flex gap-1.5"
              aria-label={`Trained ${trained} of 7 days this week`}
            >
              {week.map((d, i) => (
                <span key={d.key} className="flex flex-col items-center gap-1">
                  <span
                    className={`w-5 h-5 rounded-sm ${d.trained ? 'bg-white' : 'bg-white/15'} ${
                      d.key === key
                        ? 'ring-1 ring-offset-2 ring-offset-transparent ring-white/60'
                        : ''
                    }`}
                  />
                  <span className="font-ui text-label text-white/45">{D1[i]}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <Session
        programs={programs}
        exercises={exercises}
        programId={programId}
        onProgram={setChosen}
        onEditProgram={onEditProgram}
      />

      <Progress lifts={lifts} exercises={exercises} />

      <section aria-label="Body">
        <h2 className="font-compressed text-poster-md uppercase text-ink">Body</h2>
        <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-5">
          <WeightCard />
          <NutritionCard />
        </div>
      </section>
    </>
  );
}

function HeroStat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="font-ui text-label uppercase text-white/55">{label}</p>
      <p className="mt-1.5 font-compressed text-poster-md text-white truncate">{children}</p>
    </div>
  );
}

export const GymPage = memo(GymPageInner);
