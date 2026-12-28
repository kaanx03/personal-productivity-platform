import { memo, useState } from 'react';
import { motion } from 'motion/react';
import { meditationHero } from '../../assets/backgrounds';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { AutoHeight } from '../../components/ui/AutoHeight';
import { Button, IconButton } from '../../components/ui/Button';
import { DayCorrection } from '../../components/ui/DayCorrection';
import { Segmented } from '../../components/ui/Field';
import { dkey, recentDays, today as todayFn } from '../../domain/dates';
import {
  MEDITATION_LENGTHS,
  MEDITATION_LIMITS,
  meditationDays,
  meditationOn,
  meditationStats,
} from '../../domain/meditation';
import { useI18n } from '../../i18n';
import { smooth, stagger } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';
import { useMeditationMinutes } from '../habits/useHabitLogs';
import { useMeditation } from './session';

/** The window the history covers. */
const HISTORY_DAYS = 30;

const rise = (i: number) => ({
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: stagger(i, 0.06),
});

/**
 * The Meditation page: how long, Begin, and the last thirty days.
 *
 * A log, not a scoreboard: minutes and days, ink like every total, no streak and nothing
 * that turns red. The timer is a screen of its own (`MeditationSession`), so there is
 * nothing here to look at while sitting.
 */
function MeditationPageInner() {
  const minutes = useMeditationMinutes();
  const length = useAppStore((s) => s.data.prefs.meditationMinutes);
  const setPrefs = useAppStore((s) => s.setPrefs);
  const begin = useMeditation((s) => s.begin);
  const tx = useI18n();
  const t = todayFn();
  const today = meditationOn(minutes, dkey(t));
  const hero = meditationHero();

  return (
    <>
      <motion.section
        {...rise(0)}
        className="on-dark relative isolate overflow-hidden rounded-lg shadow-card px-6 md:px-9 py-7 md:py-9 md:min-h-[320px] flex flex-col"
        aria-label={tx.t('nav.meditation')}
      >
        {hero ? (
          <img
            src={hero}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 -z-10 w-full h-full object-cover object-[center_42%]"
          />
        ) : null}
        {/* In colour, as the Calories hero is: darker on the left where the words are. */}
        <div
          className="absolute inset-0 -z-10"
          aria-hidden="true"
          style={{
            background:
              'linear-gradient(90deg, rgba(10,10,9,0.78) 0%, rgba(10,10,9,0.62) 45%, rgba(10,10,9,0.28) 100%)',
          }}
        />
        <p className="font-ui text-label uppercase text-white/80">{tx.longDate(t)}</p>
        <h1 className="mt-2 font-display text-display text-white">
          {today > 0 ? (
            <>
              <AnimatedNumber value={today} step={1} format={tx.duration} />{' '}
              {tx.t('meditation.todayWord')}
            </>
          ) : (
            tx.t('meditation.nothingToday')
          )}
        </h1>
        <div className="mt-7 md:mt-auto flex flex-wrap items-center gap-3">
          <div className="w-full sm:w-[380px]">
            <Segmented
              onPhoto
              label={tx.t('meditation.length')}
              value={String(length)}
              onChange={(v) => setPrefs({ meditationMinutes: Number(v) })}
              options={MEDITATION_LENGTHS.map((n) => ({
                value: String(n),
                label: tx.duration(n),
              }))}
            />
          </div>
          <Button
            variant="onPhotoSolid"
            size="lg"
            icon="play_arrow"
            className="w-full sm:w-auto"
            onClick={() => begin(length)}
          >
            {tx.t('meditation.begin')}
          </Button>
        </div>
      </motion.section>

      <motion.div {...rise(1)}>
        <History />
      </motion.div>
    </>
  );
}

/**
 * The last thirty days: the minutes in all, the days with any, the longest, and a bar a day.
 * A day sat without the timer, or not at all, is put right as steps are: the pencil, or a
 * press on one of the last seven bars, opens it in a stepper (`DayCorrection`).
 */
function History() {
  const minutes = useMeditationMinutes();
  const setMeditation = useAppStore((s) => s.setMeditation);
  const tx = useI18n();
  const t = todayFn();
  const days = meditationDays(minutes, t, HISTORY_DAYS);
  const stats = meditationStats(days);
  const top = Math.max(20, stats.longest);

  const recent = recentDays(t);
  const [editing, setEditing] = useState(false);
  const [pickedKey, setPickedKey] = useState(dkey(t));
  const [fix, setFix] = useState<number | null>(null);
  const picked = recent.find((d) => d.key === pickedKey) ?? recent[recent.length - 1];
  const stored = meditationOn(minutes, picked.key);
  const fixed = fix ?? stored;
  const note =
    fix !== null && fix !== stored
      ? tx.t('correct.was', { value: tx.duration(stored) })
      : stored === 0
        ? tx.t('correct.nothing')
        : null;

  function correct(dayKey: string) {
    setPickedKey(dayKey);
    setFix(null);
    setEditing(true);
  }
  function cancel() {
    setFix(null);
    setEditing(false);
  }
  function save(typed: number = fixed) {
    if (typed !== stored) {
      setMeditation(typed, picked.key);
      toast.done(tx.t('meditation.saved'));
    }
    cancel();
  }

  const figures = [
    { label: tx.t('meditation.total'), value: stats.total, format: tx.duration },
    { label: tx.t('meditation.days'), value: stats.days, format: tx.num },
    { label: tx.t('meditation.longest'), value: stats.longest, format: tx.duration },
  ];

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7"
      aria-labelledby="meditation-history"
    >
      <div className="flex items-center justify-between gap-3 -my-1">
        <h2 id="meditation-history" className="font-sans text-title-md text-ink">
          {tx.t('meditation.lastDays', { n: HISTORY_DAYS })}
        </h2>
        <IconButton
          icon={editing ? 'close' : 'edit'}
          label={editing ? tx.t('correct.cancel') : tx.t('meditation.correct')}
          size="sm"
          aria-expanded={editing}
          onClick={() => (editing ? cancel() : correct(picked.key))}
        />
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-4 max-w-[560px]">
        {figures.map((f) => (
          <div key={f.label} className="min-w-0 flex flex-col-reverse">
            <dt className="mt-0.5 font-ui text-meta text-ink-3">{f.label}</dt>
            <dd className="figure text-num-md md:text-num-lg text-ink truncate">
              <AnimatedNumber value={f.value} step={1} format={f.format} />
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-6 flex items-end gap-[3px] md:gap-1.5 h-[120px]">
        {days.map((d, i) => {
          const canFix = i >= days.length - recent.length;
          return (
            <span
              key={d.key}
              className={`flex-1 min-w-0 h-full flex items-end ${canFix ? 'cursor-pointer' : ''}`}
              onClick={canFix ? () => correct(d.key) : undefined}
              title={`${d.current ? tx.t('common.today') : tx.longDate(d.date)} · ${
                d.minutes > 0 ? tx.duration(d.minutes) : tx.t('meditation.none')
              }`}
            >
              <motion.span
                className={`block w-full rounded-[3px] ${
                  d.minutes > 0 ? 'bg-ink' : 'bg-surface-sunken'
                } ${
                  editing && d.key === picked.key
                    ? 'shadow-[0_0_0_2px_rgb(var(--c-surface)),0_0_0_3.5px_rgb(var(--c-ink-3))]'
                    : ''
                }`}
                initial={false}
                animate={{ height: `${d.minutes > 0 ? Math.max(6, (d.minutes / top) * 100) : 4}%` }}
                transition={smooth}
              />
            </span>
          );
        })}
      </div>
      <div className="mt-2 flex justify-between font-ui text-meta text-ink-3">
        <span>{tx.shortDate(days[0].date.getTime())}</span>
        <span>{tx.t('common.today')}</span>
      </div>

      <AutoHeight>
        {editing ? (
          <DayCorrection
            days={recent}
            picked={picked}
            onPick={(k) => {
              setPickedKey(k);
              setFix(null);
            }}
            label={tx.t('meditation.on', { date: tx.longDate(picked.date) })}
            note={note}
            value={fixed}
            onChange={setFix}
            onCancel={cancel}
            onSave={save}
            step={5}
            min={MEDITATION_LIMITS.min}
            max={MEDITATION_LIMITS.max}
            unit={tx.t('common.min')}
          />
        ) : null}
      </AutoHeight>
    </section>
  );
}

export const MeditationPage = memo(MeditationPageInner);
