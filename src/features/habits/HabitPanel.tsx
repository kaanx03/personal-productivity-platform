import { useState } from 'react';
import { categoryImage, categoryThumb } from '../../assets/backgrounds';
import { Button, ConfirmButton } from '../../components/ui/Button';
import { Field, Segmented, TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Panel } from '../../components/ui/Panel';
import { Stepper } from '../../components/ui/Stepper';
import { WEEK, addDays, dkey, today as todayFn } from '../../domain/dates';
import { TARGET_MAX, isDone, isScheduled } from '../../domain/habits';
import { decimalsForStep } from '../../domain/format';
import { isTimeUnit } from '../../domain/duration';
import {
  CATEGORIES,
  type Habit,
  type HabitCategory,
  type HabitType,
  type Weekday,
} from '../../domain/types';
import { LINK_ICON, doneByLink, linkOf } from '../../domain/links';
import { PER_WEEK_LIMITS } from '../../domain/weekly';
import { UNIT_PRESETS, presetFor, targetIncrement, type UnitPreset } from '../../domain/units';
import { useI18n } from '../../i18n';
import { useAppStore, type HabitDraft } from '../../store/useAppStore';
import { useHabitLogs, useLinkSources } from './useHabitLogs';

/**
 * The pictures in the order the sheet offers them: first the ones that tie a habit to
 * something (the Study timer, a workout, the day's steps, the journal, meditation),
 * then the rest as `CATEGORIES` lists them (the owner's request, October 2026).
 */
const TIED: readonly HabitCategory[] = ['studying', 'strength', 'steps', 'journal', 'meditate'];

/** What the walking picture sets: a count in steps, which is what links a habit to them. */
const STEPS_PRESET = UNIT_PRESETS.find((p) => p.unit === 'steps')!;
const PICTURES: readonly HabitCategory[] = [
  ...TIED,
  ...CATEGORIES.filter((c) => !TIED.includes(c)),
];

/**
 * Creating a habit, in the sheet that slides out of the button you pressed.
 *
 * The picture is chosen first and shown full width at the top, because it is what the
 * card will look like — the choice is visual, so the control is visual. Numbers use the
 * same Stepper as the cards, so a target is set the same way a value is logged.
 */
export function HabitPanel({
  habit,
  onSubmit,
  onDelete,
  onArchive,
  onClose,
}: {
  habit: Habit | null;
  onSubmit: (draft: HabitDraft) => void;
  onDelete?: () => void;
  /** Takes the habit off the wall, history kept; restored from Settings. */
  onArchive?: () => void;
  onClose: () => void;
}) {
  const { t, day, duration } = useI18n();
  const [name, setName] = useState(habit?.name ?? '');
  const [type, setType] = useState<HabitType>(habit?.type ?? 'check');
  const [target, setTarget] = useState(habit?.target ?? 10);
  const [unit, setUnit] = useState(habit?.unit ?? '');
  const [days, setDays] = useState<Weekday[]>(habit?.days ?? [0, 1, 2, 3, 4, 5, 6]);
  const [category, setCategory] = useState<HabitCategory>(habit?.category ?? 'default');
  // "On set days" or "Times a week" — the second wants a number, not particular days.
  const [weekly, setWeekly] = useState(Boolean(habit?.perWeek));
  const [perWeek, setPerWeek] = useState(habit?.perWeek ?? 3);
  // Set only by pressing Add, and cleared by editing that field. Leaving the name empty
  // and moving on is not a mistake yet — it used to flag on blur, and even on tapping a
  // day, which scolded a form nobody had tried to submit.
  const [nameMissing, setNameMissing] = useState(false);
  const [daysMissing, setDaysMissing] = useState(false);

  const nameError = nameMissing ? t('habit.nameMissing') : undefined;
  const daysError = daysMissing ? t('habit.daysMissing') : undefined;
  const preview = categoryImage(category);
  // Whether this habit will fill itself from a page, said on the preview rather than as a
  // new line in the form, so picking a picture never moves the fields under it.
  const link = linkOf({ type, unit: type === 'check' ? '' : unit, category });
  const timeUnit = isTimeUnit(unit);

  /**
   * How much one press adds when the habit is logged. It follows from the unit — steps
   * move by 500, time by a quarter hour — so the form never asks. It used to, and a
   * field called "Step" sitting under a unit called "steps" read like a second unit
   * had been picked. A unit nobody has a preset for moves by one.
   */
  const step = presetFor(unit)?.step ?? habit?.step ?? 1;

  /**
   * Picking a unit sets the shape of the goal, not just its label: a habit measured in
   * steps wants a target of 10,000, one measured in time wants six hours. The number
   * means something different in each — five kilometres is not five minutes — so the
   * target follows the unit rather than carrying over, including when editing. Pressing
   * the unit that is already selected changes nothing.
   */
  function applyUnitPreset(preset: UnitPreset) {
    if (preset.unit === unit.trim().toLowerCase()) return;
    setUnit(preset.unit);
    setTarget(preset.target);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setNameMissing(!name.trim());
    const noDays = !weekly && !days.length;
    setDaysMissing(noDays);
    if (!name.trim() || noDays) return;
    onSubmit({
      name: name.trim(),
      type,
      target: type === 'check' ? 1 : Math.max(0.5, target),
      unit: type === 'check' ? '' : unit.trim(),
      step: type === 'check' ? 1 : Math.max(0.1, step),
      days: weekly ? [0, 1, 2, 3, 4, 5, 6] : days,
      perWeek: weekly ? perWeek : undefined,
      category,
    });
  }

  return (
    <Panel
      title={habit ? t('habit.edit') : t('habit.new')}
      onClose={onClose}
      footer={
        <>
          {onDelete ? (
            <ConfirmButton className="mr-auto" onConfirm={onDelete}>
              {t('common.delete')}
            </ConfirmButton>
          ) : null}
          {onArchive ? (
            <Button variant="secondary" icon="inventory_2" onClick={onArchive}>
              {t('habit.archive')}
            </Button>
          ) : null}
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" form="habit-form" type="submit">
            {habit ? t('common.save') : t('habit.add')}
          </Button>
        </>
      }
    >
      <form id="habit-form" onSubmit={submit} className="space-y-7">
        {/* The card, previewed. Changing the picture changes this immediately. */}
        <div className="relative h-32 rounded-md overflow-hidden bg-ink shrink-0">
          {preview ? (
            <img
              key={preview}
              src={preview}
              alt=""
              aria-hidden="true"
              className="fade-in absolute inset-0 w-full h-full object-cover"
              style={{ filter: 'saturate(0.6) brightness(0.78)' }}
            />
          ) : null}
          <div
            className="absolute inset-0"
            aria-hidden="true"
            style={{
              background: 'linear-gradient(to top, rgba(10,11,14,0.88) 0%, rgba(10,11,14,0.2) 70%)',
            }}
          />
          {link ? (
            <p
              className="absolute top-3 left-3 max-w-[calc(100%-24px)] flex items-center gap-1.5 rounded-full px-2.5 py-1 font-ui text-meta text-white"
              style={{ background: 'rgba(10,11,14,0.62)' }}
            >
              <Icon name={LINK_ICON[link]} className="text-[14px]" />
              <span className="truncate">{t(`linkHint.${link}`)}</span>
            </p>
          ) : null}
          <p className="absolute bottom-4 left-4 right-4 font-sans text-title-sm text-white truncate">
            {name.trim() || t('habit.yourHabit')}
          </p>
        </div>

        <Field label={t('habit.picture')}>
          {() => (
            // Fourteen pictures: two rows of eight in the sheet, three of five on a phone.
            <div className="grid grid-cols-5 sm:grid-cols-8 gap-1.5">
              {PICTURES.map((c) => {
                const img = categoryThumb(c);
                const selected = category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={selected}
                    aria-label={t(`category.${c}`)}
                    title={t(`category.${c}`)}
                    onClick={() => {
                      setCategory(c);
                      // The walking picture is the steps habit (the owner, October 2026):
                      // picking it counts in steps at once, which links it to the Gym's.
                      if (c === 'steps') {
                        setType('count');
                        applyUnitPreset(STEPS_PRESET);
                      }
                    }}
                    className="pressable relative aspect-square rounded-sm overflow-hidden bg-surface-sunken"
                    style={{
                      boxShadow: selected
                        ? '0 0 0 2px rgb(var(--c-surface)), 0 0 0 4px rgb(var(--c-ink))'
                        : 'inset 0 0 0 1px rgb(var(--c-ink) / 0.08)',
                    }}
                  >
                    {img ? (
                      <img src={img} alt="" loading="lazy" className="w-full h-full object-cover" />
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </Field>

        <Field label={t('habit.name')} error={nameError}>
          {(id, describedBy) => (
            <TextInput
              id={id}
              aria-describedby={describedBy}
              invalid={Boolean(nameError)}
              maxLength={40}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setNameMissing(false);
              }}
              placeholder={t('habit.namePlaceholder')}
            />
          )}
        </Field>

        <Field label={t('habit.goal')}>
          {() => (
            <Segmented
              label={t('habit.goalType')}
              value={type}
              onChange={setType}
              options={[
                { value: 'check', label: t('habit.justDoIt') },
                { value: 'count', label: t('habit.hitNumber') },
              ]}
            />
          )}
        </Field>

        {/* Grows rather than jumping, so the sheet never snaps taller. */}
        <div
          className="grid transition-[grid-template-rows,opacity] duration-3 ease-out"
          style={{
            gridTemplateRows: type === 'count' ? '1fr' : '0fr',
            opacity: type === 'count' ? 1 : 0,
          }}
        >
          <div className="overflow-hidden">
            <div className="space-y-7 pb-1">
              {/* Units are chips, not a placeholder. A bare field reading "km" looks
                  like a fixed choice — there is nothing to tell you hours are allowed.
                  Picking one also sets a sensible target and step, so a six-hour study
                  goal is two clicks rather than a thousand presses. */}
              <Field label={t('habit.measuredIn')} hint={t('habit.orOwn')}>
                {(id) => (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap gap-1.5">
                      {UNIT_PRESETS.map((p) => {
                        const selected = unit.trim().toLowerCase() === p.unit;
                        return (
                          <button
                            key={p.unit}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => applyUnitPreset(p)}
                            className={`pressable h-8 px-3 rounded font-ui text-button-sm transition-colors duration-150 ease-out ${
                              selected
                                ? 'bg-action text-on-action'
                                : 'bg-surface-sunken text-ink-3 hover:bg-action-soft hover:text-ink'
                            }`}
                          >
                            {p.unit}
                          </button>
                        );
                      })}
                    </div>
                    <TextInput
                      id={id}
                      value={unit}
                      maxLength={12}
                      onChange={(e) => setUnit(e.target.value)}
                      placeholder={t('habit.somethingElse')}
                      aria-label={t('habit.unit')}
                    />
                  </div>
                )}
              </Field>

              {/* Target is the only number the form asks for. The logging step comes
                  from the unit — a field called "Step" underneath a unit called "steps"
                  read like a second unit had been picked. */}
              <Field label={t('habit.target')} hint={t('habit.targetHint')}>
                {() => (
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 items-center">
                    <Stepper
                      label={t('habit.target')}
                      value={target}
                      step={targetIncrement(target, unit)}
                      min={step}
                      max={TARGET_MAX}
                      decimals={decimalsForStep(step)}
                      onChange={setTarget}
                      format={timeUnit ? duration : undefined}
                      editUnit={timeUnit ? t('common.min') : undefined}
                    />
                    <span className="font-ui text-meta text-ink-4 whitespace-nowrap">
                      {timeUnit ? t('common.perDay') : unit.trim() || t('common.perDay')}
                    </span>
                  </div>
                )}
              </Field>
            </div>
          </div>
        </div>

        <Field label={t('habit.days')} error={weekly ? undefined : daysError}>
          {() => (
            <div className="space-y-2.5">
              <Segmented
                label={t('habit.howOften')}
                value={weekly ? 'weekly' : 'days'}
                onChange={(v) => {
                  setWeekly(v === 'weekly');
                  setDaysMissing(false);
                }}
                options={[
                  { value: 'days', label: t('habit.onSetDays') },
                  { value: 'weekly', label: t('habit.timesAWeek') },
                ]}
              />
              {/* The row under it swaps between the day chips and a count; both are one
                  control high, so the sheet does not move when it changes. */}
              {weekly ? (
                <div className="flex items-center gap-3">
                  <div className="w-[200px]">
                    <Stepper
                      label={t('habit.timesAWeek')}
                      value={perWeek}
                      step={1}
                      min={PER_WEEK_LIMITS.min}
                      max={PER_WEEK_LIMITS.max}
                      onChange={setPerWeek}
                    />
                  </div>
                  <span className="font-ui text-meta text-ink-3">{t('habit.timesAWeekAny')}</span>
                </div>
              ) : (
                <div className="flex gap-1.5">
                  {WEEK.map((d) => {
                    const on = days.includes(d);
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={on}
                        aria-label={day(d, 'full')}
                        onClick={() => {
                          setDays((prev) => (on ? prev.filter((x) => x !== d) : [...prev, d]));
                          setDaysMissing(false);
                        }}
                        className={`pressable flex-1 h-10 rounded font-ui text-button-sm ${
                          on
                            ? 'bg-action text-on-action'
                            : 'bg-surface-sunken text-ink-3 hover:bg-action-soft hover:text-ink'
                        }`}
                      >
                        {day(d, 'min')}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </Field>

        {habit ? <PastDays habit={habit} /> : null}
      </form>
    </Panel>
  );
}

/**
 * The seven days before today, to put right: a day that was done and not marked, or marked
 * by mistake. Each press writes at once — it is the log, not a setting of the habit, so it
 * does not wait for Save. A day its page filled (a linked habit) is shown and locked:
 * unmarking it here could not remove the workout or the focus time behind it.
 */
function PastDays({ habit }: { habit: Habit }) {
  const logs = useHabitLogs();
  const src = useLinkSources();
  const setValue = useAppStore((s) => s.setValue);
  const { t, day, shortDate } = useI18n();
  const link = linkOf(habit);
  const today = todayFn();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 7));

  return (
    <div>
      <p className="font-ui text-label uppercase text-ink-3">{t('habit.last7')}</p>
      <div className="mt-2 grid grid-cols-7 gap-1.5">
        {days.map((d) => {
          const key = dkey(d);
          const on = isDone(logs, habit, key);
          const byPage = link !== null && doneByLink(habit, src, key);
          const open = isScheduled(habit, d);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              disabled={!open || byPage}
              title={
                byPage && link
                  ? t('habit.fromPage', { page: t(`link.${link}`) })
                  : !open
                    ? t('habit.notADay')
                    : `${shortDate(d.getTime())} · ${on ? t('habit.dayDone') : t('habit.dayNotDone')}`
              }
              aria-label={`${day(d.getDay(), 'full')} ${d.getDate()}, ${on ? t('habit.dayDone') : t('habit.dayNotDone')}`}
              onClick={() => setValue(habit.id, key, on ? 0 : habit.target)}
              // A day its page filled reads as done, at full strength — it is locked, not
              // unavailable; only a day the habit is not due on fades.
              className={`pressable h-12 rounded flex flex-col items-center justify-center gap-0.5 ${
                on
                  ? 'bg-action text-on-action'
                  : 'bg-surface-sunken text-ink-3 hover:bg-action-soft hover:text-ink'
              } ${byPage ? 'disabled:opacity-100 disabled:cursor-default' : ''}`}
            >
              <span className="font-ui text-label">{day(d.getDay(), 'min')}</span>
              <span className="figure text-num-sm">{d.getDate()}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-meta text-ink-4">{t('habit.last7Hint')}</p>
    </div>
  );
}
