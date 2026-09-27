import { memo, useState } from 'react';
import { categoryImage } from '../../assets/backgrounds';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { dkey, longDate, today as todayFn } from '../../domain/dates';
import { num, plural } from '../../domain/format';
import { liftsOn, nextProgram, setsOf, trainingWeek, volumeOf, weekVolume } from '../../domain/gym';
import { latestWeight, weightSeries } from '../../domain/nutrition';
import { useAppStore } from '../../store/useAppStore';
import { NutritionCard } from '../nutrition/NutritionCard';
import { WeightCard } from '../nutrition/WeightCard';
import { History } from './History';
import { Progress } from './Progress';
import { Workout } from './Workout';

const D1 = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/**
 * The Gym, on the night theme.
 *
 * Built around one card — the program, with today's sets logged into it — and everything
 * else beside it rather than in front of it: the history of past sessions, the progress it
 * adds up to, and the body numbers. Plain type throughout; the page is dark, not loud.
 *
 * Still the same system underneath: every neutral is inverted by `data-theme="night"`,
 * set by App while this page is open. And still no hue — progress on a lift is a signed
 * number, not a green one.
 */
function GymPageInner() {
  const lifts = useAppStore((s) => s.data.lifts);
  const programs = useAppStore((s) => s.data.programs);
  const exercises = useAppStore((s) => s.data.exercises);
  const weights = useAppStore((s) => s.data.weights);

  const t = todayFn();
  const key = dkey(t);
  const today = liftsOn(lifts, key);

  // Open on the day today's sets belong to, else the next one in the rotation.
  const [chosen, setChosen] = useState<string | null>(null);
  const program = programs.find((p) => p.id === chosen) ?? nextProgram(programs, lifts, key);
  const programId = program?.id ?? null;

  const week = trainingWeek(lifts, t);
  const trained = week.filter((d) => d.trained).length;
  const weight = latestWeight(weightSeries(weights, t, 60));
  const hero = categoryImage('strength');

  return (
    <>
      <section
        className="on-dark relative isolate overflow-hidden rounded-lg px-6 md:px-9 py-7 md:py-8"
        aria-label="Gym"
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

        <p className="font-ui text-label uppercase text-white/70">Gym · {longDate(t)}</p>
        <h1 className="mt-2 font-display text-display text-white">
          {today.length
            ? program
              ? `${program.name} day`
              : 'Training day'
            : program
              ? `${program.name} day`
              : 'Workout'}
        </h1>

        <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-5">
          <HeroStat label="Today">
            <AnimatedNumber value={setsOf(today)} step={1} format={(v) => plural(v, 'set')} />
          </HeroStat>
          <HeroStat label="Lifted today">
            <AnimatedNumber value={volumeOf(today)} step={10} format={(v) => `${num(v)} kg`} />
          </HeroStat>
          <HeroStat label="This week">{`${num(weekVolume(lifts, t))} kg`}</HeroStat>
          <div className="min-w-0">
            <p className="font-ui text-label uppercase text-white/70">
              Trained {trained} of 7 days
            </p>
            <div className="mt-2 flex gap-1.5">
              {week.map((d, i) => (
                <span key={d.key} className="flex flex-col items-center gap-1">
                  <span
                    className={`w-6 h-6 rounded-sm ${d.trained ? 'bg-white' : 'bg-white/15'} ${
                      d.key === key ? 'shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.7)]' : ''
                    }`}
                  />
                  <span className="font-ui text-label text-white/60">{D1[i]}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
        {weight ? (
          <p className="mt-5 font-ui text-meta text-white/70">
            Body weight <span className="text-white">{weight.kg.toFixed(1)} kg</span>
          </p>
        ) : null}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
        <Workout
          programs={programs}
          exercises={exercises}
          programId={programId}
          onProgram={setChosen}
        />
        <History lifts={lifts} programs={programs} exercises={exercises} />
      </div>

      <Progress lifts={lifts} exercises={exercises} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <WeightCard />
        <NutritionCard />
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
