import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { AnimatedNumber } from '../../components/ui/AnimatedNumber';
import { AutoHeight } from '../../components/ui/AutoHeight';
import { Button, IconButton } from '../../components/ui/Button';
import { DayCorrection } from '../../components/ui/DayCorrection';
import { Stepper } from '../../components/ui/Stepper';
import { WEEK, dkey, recentDays, today as todayFn } from '../../domain/dates';
import { STEPS_LIMITS, stepsAverage, stepsGoal, stepsOn, stepsWeek } from '../../domain/steps';
import { useI18n } from '../../i18n';
import { smooth } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';
import { useSteps } from '../habits/useHabitLogs';

/** One press: the grain a step count is usually read off a phone in. */
const STEP = 500;

/**
 * Steps walked today, and the week behind them. It took the calorie card's place on the
 * Gym page when calories moved to a page of their own.
 *
 * The count is the phone's or the watch's, typed once: logging sets the day's total rather
 * than adding to it, so typing it again later in the day corrects it. A habit counted in
 * steps reads this count (`links.ts`) — the walk card on Today and this one are the same
 * number, whichever it was typed into.
 *
 * Ink, not the ramp: steps are a total, not progress on a goal. When a steps habit gives a
 * goal, the bar and the week measure against it; the habit's card is where it is earned.
 *
 * A past day is put right as the focus week's is: the pencil, or a press on a day's bar,
 * opens the day's count in a stepper (`DayCorrection`), and Save sets it. The count is often
 * typed the next morning, so the days are the last seven, not this week alone.
 */
export function StepsCard() {
  // A walk habit's own entry counts here too, so this is always the card's number.
  const steps = useSteps();
  const habits = useAppStore((s) => s.data.habits);
  const setSteps = useAppStore((s) => s.setSteps);
  const tx = useI18n();

  const t = todayFn();
  const key = dkey(t);
  const count = stepsOn(steps, key);
  const goal = stepsGoal(habits);
  const week = stepsWeek(steps, t);
  const average = stepsAverage(week);
  const top = Math.max(goal ?? 0, ...week.map((d) => d.count), 1);

  const [draft, setDraft] = useState(count);
  // Follow a count set somewhere else — the walk habit's card — without touching one being
  // typed here.
  const lastSeen = useRef(count);
  useEffect(() => {
    if (count !== lastSeen.current) {
      lastSeen.current = count;
      setDraft(count);
    }
  }, [count]);

  const logged = count > 0;

  // Putting a past day right (`DayCorrection`): which day, and the count drafted for it.
  const days = recentDays(t);
  const [editing, setEditing] = useState(false);
  const [pickedKey, setPickedKey] = useState(key);
  const [fix, setFix] = useState<number | null>(null);
  const picked = days.find((d) => d.key === pickedKey) ?? days[days.length - 1];
  const stored = stepsOn(steps, picked.key);
  const fixed = fix ?? stored;
  const note =
    fix !== null && fix !== stored
      ? tx.t('correct.was', { value: tx.num(stored) })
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
      setSteps(typed, picked.key);
      toast.done(tx.t('steps.saved'));
    }
    cancel();
  }

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7 flex flex-col"
      aria-label={tx.t('steps.title')}
    >
      <div className="flex items-center justify-between gap-3 -my-1">
        <h2 className="font-sans text-title-md text-ink">{tx.t('steps.title')}</h2>
        <span className="flex items-center gap-1">
          <span className="font-ui text-meta text-ink-3">{tx.t('week.title')}</span>
          <IconButton
            icon={editing ? 'close' : 'edit'}
            label={editing ? tx.t('correct.cancel') : tx.t('steps.correct')}
            size="sm"
            aria-expanded={editing}
            onClick={() => (editing ? cancel() : correct(picked.key))}
          />
        </span>
      </div>

      <p className="mt-3 flex flex-wrap items-baseline gap-x-3">
        <span className="figure text-num-xl text-ink">
          <AnimatedNumber value={count} step={STEP} format={tx.num} />
        </span>
        <span className="font-ui text-meta text-ink-3">
          {goal ? tx.t('steps.ofGoal', { goal: tx.num(goal) }) : tx.t('steps.today')}
        </span>
      </p>
      {goal ? (
        <div
          className="mt-2.5 h-[5px] rounded-sm bg-surface-sunken overflow-hidden"
          role="progressbar"
          aria-valuenow={Math.round(Math.min(1, count / goal) * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={tx.t('steps.againstGoal')}
        >
          <motion.div
            className="h-full rounded-sm bg-ink"
            initial={false}
            animate={{ width: `${Math.min(1, count / goal) * 100}%` }}
            transition={smooth}
          />
        </div>
      ) : null}

      {/* The week, Monday first: a bar per day, its count under it. The goal, if there is
          one, is the dashed line the bars are read against. */}
      <div className="mt-5 flex-1 min-h-[150px] flex flex-col">
        <div className="relative flex-1 grid grid-cols-7 gap-2 items-end">
          {goal ? (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 border-t border-dashed border-hairline-strong"
              style={{ bottom: `${(goal / top) * 100}%` }}
            />
          ) : null}
          {/* A day so far is pressed to put it right (the pencil is the keyboard's way). */}
          {week.map((d) => (
            <span
              key={d.key}
              className={`relative h-full flex items-end ${d.future ? '' : 'cursor-pointer'}`}
              onClick={d.future ? undefined : () => correct(d.key)}
            >
              <motion.span
                className={`block w-full rounded-sm ${
                  d.count > 0 ? 'bg-ink' : d.future ? 'bg-transparent' : 'bg-surface-sunken'
                } ${
                  (editing ? d.key === picked.key : d.current)
                    ? 'shadow-[inset_0_0_0_1.5px_rgb(var(--c-ink-3))]'
                    : ''
                }`}
                initial={false}
                animate={{ height: `${Math.max(d.count > 0 ? 4 : 2, (d.count / top) * 100)}%` }}
                transition={smooth}
                title={tx.t('steps.dayTitle', {
                  day: tx.day(d.date.getDay(), 'full'),
                  n: tx.num(d.count),
                })}
              />
            </span>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-7 gap-2">
          {week.map((d, i) => (
            <span key={d.key} className="flex flex-col items-center">
              <span
                className={`font-ui text-label ${
                  (editing ? d.key === picked.key : d.current) ? 'text-ink' : 'text-ink-3'
                }`}
              >
                {tx.day(WEEK[i], 'min')}
              </span>
            </span>
          ))}
        </div>
        <p className="mt-3 text-meta text-ink-3">
          {average ? tx.t('steps.average', { n: tx.num(average) }) : tx.t('steps.none')}
        </p>
      </div>

      <AutoHeight>
        {editing ? (
          <DayCorrection
            days={days}
            picked={picked}
            onPick={(k) => {
              setPickedKey(k);
              setFix(null);
            }}
            label={tx.t('steps.on', { date: tx.longDate(picked.date) })}
            note={note}
            value={fixed}
            onChange={setFix}
            onCancel={cancel}
            onSave={save}
            step={STEP}
            min={STEPS_LIMITS.min}
            max={STEPS_LIMITS.max}
            unit={tx.t('steps.unit')}
          />
        ) : (
          <form
            className="mt-5 pt-5 border-t border-hairline flex flex-wrap items-center gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              setSteps(draft);
            }}
          >
            <div className="w-[220px]">
              <Stepper
                label={tx.t('steps.title')}
                value={draft}
                step={STEP}
                min={STEPS_LIMITS.min}
                max={STEPS_LIMITS.max}
                unit={tx.t('steps.unit')}
                onChange={setDraft}
                onSubmit={(v) => setSteps(v)}
              />
            </div>
            <Button type="submit" variant={logged ? 'secondary' : 'primary'}>
              {logged ? tx.t('steps.update') : tx.t('steps.log')}
            </Button>
          </form>
        )}
      </AutoHeight>
    </section>
  );
}
