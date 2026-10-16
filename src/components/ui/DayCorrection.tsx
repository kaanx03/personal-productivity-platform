import { motion } from 'motion/react';
import type { RecentDay } from '../../domain/dates';
import { useI18n } from '../../i18n';
import { smooth } from '../../lib/motion';
import { Button } from './Button';
import { Segmented } from './Field';
import { Stepper } from './Stepper';

/**
 * Putting a past day right: which day, what it holds, a stepper, Cancel and Save. The focus
 * week's correction (`FocusWeek`), for the cards whose one number a day is typed in from
 * somewhere else and may be typed late: the steps a phone counted, the morning's weight
 * (the audit, October 2026: yesterday's steps could not be entered the next morning).
 *
 * The stepper only drafts; Save sets the day, Cancel leaves it. Laid out as the focus week's
 * row: the day on the left, the value and its two actions on the right, and on a phone the
 * stepper the card's width with Cancel and Save sharing the line under it.
 */
export function DayCorrection({
  days,
  picked,
  onPick,
  label,
  note,
  value,
  onChange,
  onCancel,
  onSave,
  step,
  min,
  max,
  unit,
}: {
  /** The days that can be put right, oldest first (`recentDays`). */
  days: RecentDay[];
  picked: RecentDay;
  onPick: (key: string) => void;
  /** The stepper's name, the day in it: "Steps on Sunday, 12 October". */
  label: string;
  /** Quiet words after the date: what the day held ("was 6,500"), or that it holds nothing. */
  note: string | null;
  value: number;
  onChange: (v: number) => void;
  onCancel: () => void;
  /** Save, or Enter in the typed field (which hands over the number typed). */
  onSave: (typed?: number) => void;
  step: number;
  min: number;
  max: number;
  unit?: string;
}) {
  const tx = useI18n();
  return (
    <motion.div
      className="mt-5 pt-5 border-t border-hairline space-y-3"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={smooth}
    >
      <Segmented
        label={tx.t('correct.day')}
        value={picked.key}
        onChange={onPick}
        options={days.map((d) => ({
          value: d.key,
          label: d.current ? tx.t('common.today') : tx.day(d.date.getDay(), 'abbr'),
        }))}
      />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="min-w-0 flex-1 text-body-sm text-ink-2">
          {tx.longDate(picked.date)}
          {note ? <span className="text-ink-3">{` · ${note}`}</span> : null}
        </p>
        <div className="ml-auto w-full md:w-auto flex flex-col md:flex-row md:items-center gap-2">
          <div className="w-full md:w-[200px]">
            <Stepper
              value={value}
              step={step}
              min={min}
              max={max}
              unit={unit}
              label={label}
              onChange={onChange}
              onSubmit={onSave}
            />
          </div>
          <div className="grid grid-cols-2 gap-2 md:flex md:items-center">
            <Button size="sm" variant="ghost" onClick={onCancel}>
              {tx.t('common.cancel')}
            </Button>
            <Button size="sm" variant="primary" icon="check" onClick={() => onSave()}>
              {tx.t('common.save')}
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
