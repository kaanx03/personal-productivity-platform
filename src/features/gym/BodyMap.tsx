import { memo, useEffect, useMemo, useState } from 'react';
import { dkey, today as todayFn } from '../../domain/dates';
import {
  BODY_MUSCLES,
  MUSCLE_PERIODS,
  SILHOUETTE,
  muscleLevels,
  muscleLoad,
  periodStart,
  rankedMuscles,
  type BodyMuscle,
  type MuscleLevel,
  type MusclePeriod,
} from '../../domain/muscles';
import { SCALE } from '../../domain/scale';
import type { Exercise, LiftMap } from '../../domain/types';
import { useI18n } from '../../i18n';
import { loadOnce } from '../../lib/loadOnce';
import { usePhone } from '../../lib/usePhone';

type View = { vb: string; parts: Record<string, string[]> };
type Drawing = { male: { front: View; back: View }; female: { front: View; back: View } };

/** The drawing (MuscleMap, MIT — see `scripts/body.mjs`), loaded once, when first shown. */
const loadDrawing: () => Promise<Drawing> = loadOnce(() =>
  import('../../assets/body.json').then((m) => m.default as unknown as Drawing),
);

/**
 * The green a worked muscle wears: the ramp's own (step 4), deeper the more it was worked.
 * The owner asked for the worked muscles in green, as the apps that draw this do; it is
 * the ramp's green, not a new hue, and every shade is also said in words: each muscle names
 * its sets on hover, and the whole list is there for a screen reader.
 */
const GREEN = SCALE[4].color;
const SHADE: Record<MuscleLevel, number> = { 1: 0.4, 2: 0.7, 3: 1 };

/**
 * Which muscles the training worked, on a body seen from the front and the back — in the
 * Gym hero, so it is the first thing on the page.
 *
 * Each set counts in full for the muscles an exercise mainly works and as half for those
 * that help (`domain/muscles.ts`); a muscle is shaded against the most-worked one of the
 * period, so the map reads as balance: what was trained, what was not. The workout being
 * entered counts as it is logged, as the hero's other figures do.
 */
export function BodyMap({
  lifts,
  exercises,
  female,
}: {
  lifts: LiftMap;
  exercises: readonly Exercise[];
  female: boolean;
}) {
  const tx = useI18n();
  const [picked, setPeriod] = useState<MusclePeriod>('week');
  // A phone shows the week, with nothing to choose (the owner, October 2026).
  const phone = usePhone();
  const period: MusclePeriod = phone ? 'week' : picked;
  const [shapes, setShapes] = useState<Drawing | null>(null);

  useEffect(() => {
    let live = true;
    loadDrawing().then(
      (d) => live && setShapes(d),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, []);

  const todayKey = dkey(todayFn());
  const load = useMemo(
    () => muscleLoad(lifts, exercises, periodStart(period, todayFn()), todayKey),
    [lifts, exercises, period, todayKey],
  );
  const levels = muscleLevels(load);
  const ranked = rankedMuscles(load);
  // Whole sets: a helping muscle's half sets are counted, but said as the nearest whole.
  const sets = (v: number) => tx.tn('count.set', Math.max(1, Math.round(v)));
  // Each muscle's name and sets, for its title.
  const titles = Object.fromEntries(
    BODY_MUSCLES.map((m) => {
      const v = load[m] ?? 0;
      const muscle = tx.t(`bodyPart.${m}`);
      return [
        m,
        v > 0
          ? tx.t('bodyMap.muscle', { muscle, sets: sets(v) })
          : tx.t('bodyMap.untouched', { muscle }),
      ];
    }),
  ) as Record<BodyMuscle, string>;
  const body = shapes ? (female ? shapes.female : shapes.male) : null;
  const legend = (
    <div
      className="flex items-center gap-2 font-ui text-label uppercase text-white/60"
      aria-hidden="true"
    >
      {tx.t('bodyMap.less')}
      {([1, 2, 3] as const).map((l) => (
        <span
          key={l}
          className="w-4 h-2.5 rounded-sm"
          style={{ backgroundColor: GREEN, opacity: SHADE[l] }}
        />
      ))}
      {tx.t('bodyMap.more')}
    </div>
  );

  return (
    // One width whatever it says: the hero's right column is sized by this, and when the
    // line naming the most-worked muscles sat under the map, every set logged lengthened it
    // and pushed the figures left. That line is now for screen readers only.
    <div
      className="flex flex-col items-center gap-4 w-full lg:w-[340px]"
      aria-label={tx.t('bodyMap.aria')}
    >
      {phone ? (
        // On a phone the map stands alone under the week, with no label or shades over it
        // (the owner, October 2026); a screen reader still hears which week it is.
        <p className="sr-only">{tx.t('bodyMap.thisWeek')}</p>
      ) : (
        <div
          role="group"
          aria-label={tx.t('bodyMap.period')}
          className="flex items-center gap-0.5 rounded-full bg-white/10 p-1"
        >
          {MUSCLE_PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={p === period}
              onClick={() => setPeriod(p)}
              className={`h-7 px-3 rounded-full font-ui text-meta transition-colors duration-2 ease-out ${
                p === period
                  ? 'bg-white text-on-white'
                  : 'text-white/70 hover:text-white hover:bg-white/10'
              }`}
            >
              {tx.t(`bodyMap.${p}`)}
            </button>
          ))}
        </div>
      )}

      {/* Both figures keep their height while the drawing loads, so nothing below moves. On
          a narrow phone they are drawn smaller (68% of the screen's width at most): at 360px
          the pair at full height was wider than the hero and was cut at its right edge. */}
      <div className="flex items-end justify-center gap-6 h-[calc(min(272px,68vw)_+_24px)]">
        {body ? (
          <>
            <Figure
              view={body.front}
              title={tx.t('bodyMap.front')}
              levels={levels}
              titles={titles}
            />
            <Figure view={body.back} title={tx.t('bodyMap.back')} levels={levels} titles={titles} />
          </>
        ) : null}
      </div>

      {phone ? null : legend}
      {/* The shades in words, for a screen reader; each muscle also names its sets on hover. */}
      <p className="sr-only">
        {ranked.length
          ? tx.t('bodyMap.most', {
              list: ranked.map((r) => `${tx.t(`bodyPart.${r.muscle}`)} ${sets(r.sets)}`).join(', '),
            })
          : tx.t('bodyMap.none')}
      </p>
    </div>
  );
}

/** Two flat maps hold the same entries. */
const sameEntries = (a: object, b: object): boolean => {
  const ka = Object.keys(a);
  return (
    ka.length === Object.keys(b).length &&
    ka.every((k) => (a as Record<string, unknown>)[k] === (b as Record<string, unknown>)[k])
  );
};

/**
 * One side of the body. The parts that carry no load are the silhouette; each muscle is a
 * group of paths with its name and its sets as a title, shaded green by how hard it was
 * worked, or left grey. The fill eases between shades when the period changes.
 *
 * Hundreds of paths, so it is rebuilt only when a shade or a title changes: the map gets new
 * lifts with every change to the open workout, most of which change neither.
 */
const Figure = memo(FigureInner, (a, b) => {
  return (
    a.view === b.view &&
    a.title === b.title &&
    sameEntries(a.levels, b.levels) &&
    sameEntries(a.titles, b.titles)
  );
});

function FigureInner({
  view,
  title,
  levels,
  titles,
}: {
  view: View;
  title: string;
  levels: Partial<Record<BodyMuscle, MuscleLevel>>;
  titles: Record<BodyMuscle, string>;
}) {
  return (
    <figure className="h-full flex flex-col items-center gap-1.5">
      {/* Its own layer, its painting contained (CLAUDE.md, rule 15). Without it every repaint
          of the hero re-rastered a few hundred muscle paths: switching light and dark on the
          Gym page measured about 300 ms of GPU work against 140 ms with this, which is what
          the page with no map at all costs. The owner felt it as the whole page stalling. */}
      <svg
        viewBox={view.vb}
        className="h-[min(272px,68vw)] w-auto"
        style={{ willChange: 'transform', contain: 'paint' }}
        role="img"
        aria-label={title}
      >
        {SILHOUETTE.map((part) =>
          (view.parts[part] ?? []).map((d, i) => (
            <path key={`${part}${i}`} d={d} fill="#ffffff" fillOpacity={0.1} />
          )),
        )}
        {BODY_MUSCLES.filter((m) => view.parts[m]?.length).map((m) => {
          const level = levels[m];
          return (
            <g
              key={m}
              className="transition-[fill,fill-opacity] duration-3 ease-out"
              style={{ fill: level ? GREEN : '#ffffff', fillOpacity: level ? SHADE[level] : 0.16 }}
            >
              <title>{titles[m]}</title>
              {view.parts[m].map((d, i) => (
                <path key={i} d={d} />
              ))}
            </g>
          );
        })}
      </svg>
      <figcaption className="font-ui text-label uppercase text-white/55">{title}</figcaption>
    </figure>
  );
}
