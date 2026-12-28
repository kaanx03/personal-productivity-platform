import { forwardRef, useCallback, useEffect, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { categoryThumb } from '../../assets/backgrounds';
import { isCloud } from '../../cloud/config';
import { Button, IconButton } from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import { Stepper } from '../../components/ui/Stepper';
import { addDays, today as todayFn } from '../../domain/dates';
import { isTimeUnit } from '../../domain/duration';
import { LINK_SECTION, linkOf } from '../../domain/links';
import {
  AGE_LIMITS,
  WEEKS_LIMITS,
  ageFrom,
  birthYearFor,
  buildPlan,
  usualWeeks,
  type Plan,
} from '../../domain/plan';
import { draftOf, suggestions, type Preset, type PresetId } from '../../domain/presets';
import { HEIGHT_LIMITS, NAME_MAX, WEIGHT_LIMITS } from '../../domain/profile';
import {
  ACTIVITY_LEVELS,
  BODY_GOALS,
  type Activity,
  type BodyGoal,
  type Section,
  type Sections,
  type Sex,
} from '../../domain/types';
import { t, useI18n, type I18n } from '../../i18n';
import { smooth, snappy } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';
import { NAV } from '../../app/nav';
import { Intro } from './Intro';

type Step = 'name' | 'sections' | 'goal' | 'body' | 'activity' | 'plan';

/** A goal about weight, or none — then nothing about the body is asked. */
type GoalChoice = BodyGoal | 'none';
const GOAL_CHOICES: readonly GoalChoice[] = [...BODY_GOALS, 'none'];

/**
 * The steps, from the answers so far. What will be used comes straight after the name,
 * because it decides what else is asked (the owner's order, September 2026): a goal only
 * for Gym or Calories, the body and the activity only for a goal about weight, since
 * the calorie plan is built from them. Only later steps ever come or go, so the step being
 * answered never moves.
 */
function stepsFor(mode: 'first' | 'edit', asksGoal: boolean, weightGoal: boolean): Step[] {
  return [
    ...(mode === 'first' ? (['name'] as const) : []),
    'sections',
    ...(asksGoal ? (['goal'] as const) : []),
    ...(weightGoal ? (['body', 'activity'] as const) : []),
    'plan',
  ];
}

/** The sections the setup offers, in header order. The cycle is not offered to a man. */
const SECTION_CHOICES = [
  'meditation',
  'study',
  'gym',
  'calories',
  'mood',
  'cycle',
  'quit',
] as const satisfies readonly Section[];

const latestOf = (weights: Record<string, number>): number | undefined => {
  const keys = Object.keys(weights).sort();
  return keys.length ? weights[keys[keys.length - 1]] : undefined;
};

/** A first guess at the target, a few kilos the way the goal points. */
const defaultTarget = (goal: BodyGoal | null, weight: number): number =>
  Math.round(goal === 'gain' ? weight + 3 : goal === 'lose' ? weight - 5 : weight);

/**
 * The first-run setup, and the same questions again from Settings. The first run opens on
 * the welcome (`Intro`): what Aura is and what it promises, before anything is asked.
 *
 * A full window rather than a sheet: on the first run there is nothing behind it yet, and
 * the answers decide what the app will be — which pages, which goals, which habits. One
 * question per step, each answered in place; Back never loses an answer. Nothing is asked
 * that the answers so far make pointless: no goal without Gym or Calories, no body without
 * a goal about weight. There is no Skip — with the Gym alone, "None of these" is the way
 * past the goal; with Calories a goal is needed, since the page is planned from it.
 *
 * The buttons sit in a bar pinned to the bottom of the window, each at one width: they
 * used to follow the question, so every step moved them up or down, and Skip appearing
 * and going pushed Continue sideways.
 *
 * Nothing is written until the last step. Finishing records the person, the calorie goals
 * from the plan, the sections, the weight (as today's reading, if it is new) and
 * the habits left ticked — skipping any that already exist, so running it again on a full
 * record adds nothing twice.
 */
export function SetupFlow({
  mode: initialMode,
  onDone,
}: {
  mode: 'first' | 'edit';
  onDone: () => void;
}) {
  // Held from the first render: finishing flips the record to "set up", and the steps must
  // not change under the screen while it fades out.
  const [mode] = useState(initialMode);
  // The first run opens on what Aura is; changing details later goes straight to the questions.
  const [intro, setIntro] = useState(initialMode === 'first');
  const tx = useI18n();
  const data = useAppStore((s) => s.data);
  const store = useAppStore.getState;
  const today = todayFn();

  const { profile } = data;
  const latest = latestOf(data.weights);
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const [firstName, setFirstName] = useState(profile.firstName);
  const [lastName, setLastName] = useState(profile.lastName);
  // Changing details later starts from the goal as it stands — none, when there was none.
  const [goal, setGoal] = useState<GoalChoice | null>(
    profile.goal ?? (mode === 'edit' ? 'none' : null),
  );
  const [sex, setSex] = useState<Sex | null>(profile.sex);
  const [age, setAge] = useState(() =>
    profile.birthYear !== null ? ageFrom(profile.birthYear, today) : 30,
  );
  const [height, setHeight] = useState(profile.heightCm ?? 172);
  const [weight, setWeight] = useState(latest ?? 75);
  const [activity, setActivity] = useState<Activity | null>(profile.activity);
  const [target, setTarget] = useState<number | null>(profile.targetKg);
  // Null follows the target: the usual pace until a number of weeks is picked by hand.
  const [weeks, setWeeks] = useState<number | null>(profile.targetWeeks);
  const [sections, setSections] = useState(data.sections);
  const [ticks, setTicks] = useState<Partial<Record<PresetId, boolean>>>({});

  const asksGoal = sections.gym || sections.calories;
  // The Calories page is planned from the goal, so with it kept "None of these" is not
  // offered; for the Gym alone it is.
  const goalChoices: readonly GoalChoice[] = sections.calories ? BODY_GOALS : GOAL_CHOICES;
  const goalOk = goal !== null && goalChoices.includes(goal);
  const weightGoal = asksGoal && goalOk && goal !== 'none';
  const bodyGoal: BodyGoal | null = weightGoal ? goal : null;
  // Without a goal about weight the body is not asked, and what was given before stands.
  const knownSex = weightGoal ? sex : profile.sex;
  const steps = stepsFor(mode, asksGoal, weightGoal);
  const step = steps[Math.min(index, steps.length - 1)];
  const last = step === 'plan';

  const targetKg =
    bodyGoal === 'lose' || bodyGoal === 'gain' ? (target ?? defaultTarget(bodyGoal, weight)) : null;
  const targetWeeks =
    targetKg !== null && bodyGoal && bodyGoal !== 'maintain'
      ? (weeks ?? usualWeeks(bodyGoal, weight, targetKg))
      : null;
  const plan: Plan | null =
    bodyGoal && sex && activity
      ? buildPlan({
          sex,
          age,
          heightCm: height,
          weightKg: weight,
          activity,
          goal: bodyGoal,
          targetKg,
          targetWeeks,
        })
      : null;
  const offered = suggestions({
    goal: bodyGoal,
    sections,
    existing: data.habits,
    names: (id) => [t(`preset.${id}`)],
  });
  const chosen = offered.filter((s) => ticks[s.preset.id] ?? s.ticked);

  const canGo =
    step === 'name'
      ? firstName.trim() !== ''
      : step === 'goal'
        ? goalOk
        : step === 'body'
          ? sex !== null
          : step === 'activity'
            ? activity !== null
            : true;

  function go(delta: 1 | -1) {
    setDir(delta);
    setIndex((i) => Math.min(steps.length - 1, Math.max(0, i + delta)));
  }

  function next() {
    if (!canGo) return;
    if (last) finish();
    else go(1);
  }

  function finish() {
    const s = store();
    s.setProfile({
      firstName,
      lastName,
      ...(weightGoal
        ? { sex, birthYear: birthYearFor(age, today), heightCm: height, activity }
        : {}),
      goal: bodyGoal,
      targetKg,
      targetWeeks,
      setupDone: true,
    });
    // Today's reading only when it says something new — the stepper starts from the last one.
    if (weightGoal && weight !== latest) s.setWeight(weight);
    if (plan) s.setGoals({ eat: plan.eat });
    s.setSections(knownSex === 'male' ? { ...sections, cycle: false } : sections);
    for (const { preset } of chosen) s.addHabit(draftOf(preset, tx.t(`preset.${preset.id}`)));
    if (mode === 'edit') toast.done(tx.t('setup.saved'));
    onDone();
  }

  /**
   * Each step starts at its answer — the chosen option, else its first control — for a
   * keyboard; a pointer sees no halo. A ref callback, not an effect on the index: the new
   * step mounts only once the old one has faded out, and an effect would focus the old one.
   */
  const focusStep = useCallback((node: HTMLDivElement | null) => {
    const target =
      node?.querySelector<HTMLElement>('[role=radio][aria-checked=true]') ??
      node?.querySelector<HTMLElement>('input, [role=radio], [role=checkbox], button');
    target?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [index, intro]);

  const questions = (
    <div className="min-h-screen flex flex-col" aria-label={tx.t('setup.aria')}>
      {/* The mark sits over the column, not at the window's edge: the setup is one column. */}
      <header className="h-16 w-full max-w-[640px] mx-auto px-5 md:px-0 box-content flex items-center gap-3">
        <span className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-ink" />
          <span className="font-display text-[19px] leading-none tracking-[-0.02em] text-ink">
            Aura
          </span>
        </span>
        <span className="flex-1" />
        {mode === 'edit' ? (
          <IconButton icon="close" label={tx.t('setup.close')} size="md" onClick={onDone} />
        ) : null}
      </header>

      <main className="flex-1 w-full px-5 md:px-8 pt-8 md:pt-[9vh] pb-12">
        <form
          id="setup-form"
          className="mx-auto w-full max-w-[640px]"
          onSubmit={(e) => {
            e.preventDefault();
            next();
          }}
        >
          <Progress steps={steps} index={Math.min(index, steps.length - 1)} tx={tx} />

          <AnimatePresence mode="wait" initial={false} custom={dir}>
            <motion.div
              key={step}
              ref={focusStep}
              custom={dir}
              variants={{
                enter: (d: number) => ({ opacity: 0, x: d * 24 }),
                center: { opacity: 1, x: 0 },
                exit: (d: number) => ({ opacity: 0, x: d * -24, transition: { duration: 0.12 } }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={smooth}
              className="mt-8"
            >
              {step === 'name' ? (
                <Question title={tx.t('welcome.title')} body={tx.t('welcome.body')}>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={tx.t('settings.firstName')}>
                      {(id) => (
                        <TextInput
                          id={id}
                          value={firstName}
                          maxLength={NAME_MAX}
                          autoComplete="given-name"
                          onChange={(e) => setFirstName(e.target.value)}
                        />
                      )}
                    </Field>
                    <Field label={tx.t('setup.optional', { label: tx.t('settings.lastName') })}>
                      {(id) => (
                        <TextInput
                          id={id}
                          value={lastName}
                          maxLength={NAME_MAX}
                          autoComplete="family-name"
                          onChange={(e) => setLastName(e.target.value)}
                        />
                      )}
                    </Field>
                  </div>
                  <p className="mt-3 text-meta text-ink-4">{tx.t('setup.nameHint')}</p>
                </Question>
              ) : step === 'goal' ? (
                <Question
                  title={tx.t('setup.goalTitle')}
                  body={tx.t(sections.calories ? 'setup.goalBodyCalories' : 'setup.goalBody')}
                >
                  <Choices label={tx.t('setup.goalTitle')}>
                    {goalChoices.map((g) => (
                      <Choice
                        key={g}
                        on={goal === g}
                        title={tx.t(`goal.${g}`)}
                        hint={tx.t(`goal.${g}.hint`)}
                        onClick={() => setGoal(g)}
                      />
                    ))}
                  </Choices>
                  {/* Under a goal about weight the weight opens, and — to lose or to build —
                      where it should go and by when. Everything here comes and goes with a
                      spring: the block folds open and shut, the target and the weeks fade in
                      and out where they stand. Nothing appears or vanishes in one frame. */}
                  <AnimatePresence initial={false}>
                    {weightGoal ? (
                      <Reveal key="weights">
                        <div className="relative pt-6 grid gap-x-8 gap-y-5 sm:grid-cols-3">
                          <Labelled label={tx.t('setup.weightNow')}>
                            <Stepper
                              label={tx.t('setup.weightNow')}
                              value={weight}
                              step={0.1}
                              min={WEIGHT_LIMITS.min}
                              max={WEIGHT_LIMITS.max}
                              unit="kg"
                              onChange={setWeight}
                            />
                          </Labelled>
                          <AnimatePresence initial={false} mode="popLayout">
                            {targetKg !== null && targetWeeks !== null ? (
                              <motion.div key="target" {...FIELD_FADE}>
                                <Labelled
                                  label={tx.t('setup.target')}
                                  hint={tx.t('setup.targetHint')}
                                >
                                  <Stepper
                                    label={tx.t('setup.target')}
                                    value={targetKg}
                                    step={0.5}
                                    min={WEIGHT_LIMITS.min}
                                    max={WEIGHT_LIMITS.max}
                                    unit="kg"
                                    onChange={setTarget}
                                  />
                                </Labelled>
                              </motion.div>
                            ) : null}
                            {targetKg !== null && targetWeeks !== null ? (
                              <motion.div key="weeks" {...FIELD_FADE}>
                                <Labelled
                                  label={tx.t('setup.targetWeeks')}
                                  hint={tx.t('setup.byDate', {
                                    date: dateWithYear(addDays(today, targetWeeks * 7), today, tx),
                                  })}
                                >
                                  <Stepper
                                    label={tx.t('setup.targetWeeks')}
                                    value={targetWeeks}
                                    step={1}
                                    min={WEEKS_LIMITS.min}
                                    max={WEEKS_LIMITS.max}
                                    onChange={setWeeks}
                                    format={(v) => tx.tn('count.week', v)}
                                    editUnit={tx.t('setup.weeksUnit')}
                                  />
                                </Labelled>
                              </motion.div>
                            ) : null}
                          </AnimatePresence>
                        </div>
                      </Reveal>
                    ) : null}
                  </AnimatePresence>
                </Question>
              ) : step === 'body' ? (
                <Question
                  title={tx.t('setup.aboutTitle')}
                  body={tx.t(isCloud() ? 'setup.aboutBodyCloud' : 'setup.aboutBody')}
                >
                  <Choices label={tx.t('setup.sex')} columns={2}>
                    {(['female', 'male'] as const).map((s) => (
                      <Choice
                        key={s}
                        on={sex === s}
                        title={tx.t(`setup.${s}`)}
                        onClick={() => setSex(s)}
                      />
                    ))}
                  </Choices>
                  <div className="mt-6 grid gap-x-8 gap-y-5 sm:grid-cols-2 max-w-[440px]">
                    <Labelled label={tx.t('setup.age')}>
                      <Stepper
                        label={tx.t('setup.age')}
                        value={age}
                        step={1}
                        min={AGE_LIMITS.min}
                        max={AGE_LIMITS.max}
                        unit={tx.t('setup.years')}
                        onChange={setAge}
                      />
                    </Labelled>
                    <Labelled label={tx.t('setup.height')}>
                      <Stepper
                        label={tx.t('setup.height')}
                        value={height}
                        step={1}
                        min={HEIGHT_LIMITS.min}
                        max={HEIGHT_LIMITS.max}
                        unit="cm"
                        onChange={setHeight}
                      />
                    </Labelled>
                  </div>
                </Question>
              ) : step === 'activity' ? (
                <Question title={tx.t('setup.activityTitle')} body={tx.t('setup.activityBody')}>
                  <Choices label={tx.t('setup.activityTitle')}>
                    {ACTIVITY_LEVELS.map((a) => (
                      <Choice
                        key={a}
                        on={activity === a}
                        title={tx.t(`activity.${a}`)}
                        hint={tx.t(`activity.${a}.hint`)}
                        onClick={() => setActivity(a)}
                      />
                    ))}
                  </Choices>
                </Question>
              ) : step === 'sections' ? (
                <Question title={tx.t('setup.sectionsTitle')} body={tx.t('setup.sectionsBody')}>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {SECTION_CHOICES.filter((s) => s !== 'cycle' || knownSex !== 'male').map(
                      (s) => (
                        <Toggle
                          key={s}
                          on={sections[s]}
                          icon={NAV.find((n) => n.view === s)?.icon}
                          title={tx.t(`nav.${s}`)}
                          hint={tx.t(`section.${s}.hint`)}
                          onClick={() => setSections((prev) => ({ ...prev, [s]: !prev[s] }))}
                        />
                      ),
                    )}
                  </div>
                </Question>
              ) : weightGoal ? (
                <Question title={tx.t('setup.planTitle')}>
                  <PlanSummary plan={plan} targetKg={targetKg} targetWeeks={targetWeeks} tx={tx} />
                  {offered.length ? (
                    <section className="mt-10" aria-labelledby="setup-habits">
                      <h2 id="setup-habits" className="font-sans text-title-md text-ink">
                        {tx.t('setup.habitsTitle')}
                      </h2>
                      <p className="mt-1.5 text-body-sm text-ink-3">{tx.t('setup.habitsBody')}</p>
                      <Habits
                        offered={offered}
                        ticks={ticks}
                        setTicks={setTicks}
                        sections={sections}
                        tx={tx}
                      />
                    </section>
                  ) : null}
                </Question>
              ) : (
                <Question
                  title={tx.t('setup.habitsTitle')}
                  body={offered.length ? tx.t('setup.habitsBody') : tx.t('setup.habitsNone')}
                >
                  {offered.length ? (
                    <Habits
                      offered={offered}
                      ticks={ticks}
                      setTicks={setTicks}
                      sections={sections}
                      tx={tx}
                    />
                  ) : null}
                </Question>
              )}
            </motion.div>
          </AnimatePresence>
        </form>
      </main>

      {/* Pinned to the bottom of the window, both buttons at one width, whatever the step
          and whatever it asks: they never move. Back keeps its place on the first step,
          unseen, so Continue does not shift when it appears. */}
      <footer className="sticky bottom-0 z-10 bg-canvas border-t border-hairline">
        <div className="mx-auto w-full max-w-[640px] px-5 md:px-0 box-content h-[76px] flex items-center gap-3">
          <Button
            variant="ghost"
            icon="arrow_back"
            className={`w-[120px] ${index > 0 ? '' : 'invisible'}`}
            aria-hidden={index > 0 ? undefined : true}
            tabIndex={index > 0 ? undefined : -1}
            onClick={() => go(-1)}
          >
            {tx.t('setup.back')}
          </Button>
          <span className="flex-1" />
          {last && chosen.length ? (
            <p className="text-meta text-ink-3 truncate">{tx.tn('setup.adds', chosen.length)}</p>
          ) : null}
          <Button
            type="submit"
            form="setup-form"
            variant="primary"
            className="w-[160px]"
            disabled={!canGo}
            icon={last ? 'check' : undefined}
          >
            {last
              ? mode === 'first'
                ? tx.t('setup.start')
                : tx.t('common.save')
              : tx.t('setup.continue')}
          </Button>
        </div>
      </footer>
    </div>
  );

  // The welcome gives way to the first question with a cross-fade: one screen, then the other.
  return (
    <AnimatePresence mode="wait" initial={false}>
      {intro ? (
        <motion.div key="intro" exit={{ opacity: 0, transition: { duration: 0.15 } }}>
          <Intro onStart={() => setIntro(false)} />
        </motion.div>
      ) : (
        <motion.div
          key="questions"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={smooth}
        >
          {questions}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** The suggested habits, each ticked on or off. */
function Habits({
  offered,
  ticks,
  setTicks,
  sections,
  tx,
}: {
  offered: { preset: Preset; ticked: boolean }[];
  ticks: Partial<Record<PresetId, boolean>>;
  setTicks: (
    fn: (t: Partial<Record<PresetId, boolean>>) => Partial<Record<PresetId, boolean>>,
  ) => void;
  sections: Sections;
  tx: I18n;
}) {
  return (
    <ul className="mt-4 divide-y divide-hairline">
      {offered.map(({ preset, ticked }) => {
        const on = ticks[preset.id] ?? ticked;
        return (
          <li key={preset.id}>
            <HabitRow
              preset={preset}
              on={on}
              sections={sections}
              tx={tx}
              onClick={() => setTicks((t) => ({ ...t, [preset.id]: !on }))}
            />
          </li>
        );
      })}
    </ul>
  );
}

/** A date, with its year when it is not this one — 55 weeks out is not next October. */
const dateWithYear = (d: Date, today: Date, tx: I18n): string =>
  d.getFullYear() === today.getFullYear() ? tx.longDate(d) : `${tx.longDate(d)} ${d.getFullYear()}`;

/**
 * Where in the setup this is — ink, not the ramp: it is a position, not progress on a goal.
 *
 * The steps follow the answers, so their number changes while one is being answered (a
 * goal about weight adds two). Each segment is the step it stands
 * for: one that comes grows in where it belongs and one that goes shrinks away, the rest
 * making room; the count under them rolls to its new figure. Nothing is added or taken
 * away in one frame.
 */
function Progress({ steps, index, tx }: { steps: readonly Step[]; index: number; tx: I18n }) {
  const label = tx.t('setup.step', { n: index + 1, total: steps.length });
  return (
    <div>
      <p className="relative h-4 font-ui text-label uppercase text-ink-3">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={label}
            className="absolute left-0 top-0 whitespace-nowrap"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={snappy}
          >
            {label}
          </motion.span>
        </AnimatePresence>
      </p>
      <div className="mt-2.5 flex" aria-hidden="true">
        <AnimatePresence initial={false}>
          {steps.map((s, i) => (
            <motion.span
              key={s}
              className="h-[3px] basis-0 rounded-full bg-surface-sunken overflow-hidden"
              initial={{ flexGrow: 0, marginLeft: 0, opacity: 0 }}
              animate={{ flexGrow: 1, marginLeft: i === 0 ? 0 : 6, opacity: 1 }}
              exit={{ flexGrow: 0, marginLeft: 0, opacity: 0 }}
              transition={smooth}
            >
              <motion.span
                className="block h-full bg-ink origin-left"
                initial={false}
                animate={{ scaleX: i <= index ? 1 : 0 }}
                transition={smooth}
              />
            </motion.span>
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}

/** The goal's weight fields: they fade in and out where they stand. */
const FIELD_FADE = {
  initial: { opacity: 0, y: -6 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -6 },
  transition: smooth,
} as const;

/**
 * A block that opens and shuts: its height springs from nothing to its content and back,
 * fading with it, so the page under it moves rather than jumps. It clips its content while
 * it folds, with a little room kept at the sides so a focus halo on a control at its edge is
 * not cut off (the hints under the steppers leave room at the foot).
 */
const Reveal = forwardRef<HTMLDivElement, { children: ReactNode }>(function Reveal(
  { children },
  ref,
) {
  return (
    <motion.div
      ref={ref}
      className="overflow-hidden -mx-1 px-1"
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={smooth}
    >
      {children}
    </motion.div>
  );
});

function Question({
  title,
  body,
  children,
}: {
  title: string;
  body?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <h1 className="font-display text-display-sm text-ink">{title}</h1>
      {body ? <p className="mt-2 text-body text-ink-3 max-w-[56ch]">{body}</p> : null}
      <div className="mt-7">{children}</div>
    </div>
  );
}

/**
 * The answer cards. Pressing one changes its colour at once and springs its mark in; it
 * does not shrink. A card spans the column, and the usual 3% press (`.pressable`) moved
 * its edges by twenty pixels — it read as the whole card sinking, slowly, and the owner
 * found it artificial.
 */
const CARD =
  'w-full rounded-md px-4 py-3 flex items-center gap-3 text-left transition-[background-color,box-shadow] duration-1 ease-out';
const CARD_ON = 'bg-surface shadow-[inset_0_0_0_1.5px_rgb(var(--c-ink))] active:bg-surface-hover';
const CARD_OFF = 'bg-surface-sunken hover:bg-surface-sunken-hover active:bg-surface-sunken-hover';

/** A labelled number: the label above, the stepper under it, an optional line below. */
function Labelled({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="font-ui text-label uppercase text-ink-3 mb-2">{label}</p>
      {children}
      {hint ? <p className="mt-2 text-meta text-ink-4">{hint}</p> : null}
    </div>
  );
}

function Choices({
  label,
  columns = 1,
  children,
}: {
  label: string;
  columns?: 1 | 2;
  children: ReactNode;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`grid gap-2 ${columns === 2 ? 'sm:grid-cols-2' : ''}`}
    >
      {children}
    </div>
  );
}

/** One answer among several. The chosen one is outlined in ink and its dot filled. */
function Choice({
  on,
  title,
  hint,
  onClick,
}: {
  on: boolean;
  title: string;
  hint?: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={`${CARD} min-h-[52px] ${on ? CARD_ON : CARD_OFF}`}
    >
      <span className="min-w-0 flex-1">
        <span className="block font-sans text-title-sm text-ink">{title}</span>
        {hint ? <span className="block mt-0.5 text-meta text-ink-3">{hint}</span> : null}
      </span>
      <span
        aria-hidden="true"
        className={`grid place-items-center w-5 h-5 shrink-0 rounded-full transition-[background-color,box-shadow] duration-2 ease-out ${
          on ? 'bg-action' : 'shadow-[inset_0_0_0_1.5px_rgb(var(--c-ink)/0.25)]'
        }`}
      >
        {on ? (
          <motion.span
            className="w-2 h-2 rounded-full bg-on-action"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={snappy}
          />
        ) : null}
      </span>
    </button>
  );
}

/** A section kept or not — several may be on, so it is a switch, not a radio. */
function Toggle({
  on,
  icon,
  title,
  hint,
  onClick,
}: {
  on: boolean;
  icon?: string;
  title: string;
  hint: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`${CARD} min-h-[64px] ${on ? CARD_ON : CARD_OFF}`}
    >
      {icon ? (
        <Icon name={icon} className={`text-[20px] ${on ? 'text-ink' : 'text-ink-3'}`} />
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block font-sans text-title-sm text-ink">{title}</span>
        <span className="block mt-0.5 text-meta text-ink-3">{hint}</span>
      </span>
      <Tick on={on} />
    </button>
  );
}

function Tick({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`grid place-items-center w-[22px] h-[22px] shrink-0 rounded-sm transition-[background-color,box-shadow] duration-2 ease-out ${
        on ? 'bg-action text-on-action' : 'shadow-[inset_0_0_0_1.5px_rgb(var(--c-ink)/0.25)]'
      }`}
    >
      {on ? (
        <motion.span
          className="grid place-items-center"
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={snappy}
        >
          <Icon name="check" className="text-[16px]" />
        </motion.span>
      ) : null}
    </span>
  );
}

/** What a suggestion would be: its photo, its name, how much and how often, and its page. */
function HabitRow({
  preset,
  on,
  sections,
  tx,
  onClick,
}: {
  preset: Preset;
  on: boolean;
  sections: Sections;
  tx: I18n;
  onClick: () => void;
}) {
  const amount =
    preset.type === 'check'
      ? null
      : isTimeUnit(preset.unit)
        ? tx.duration(preset.target)
        : `${tx.num(preset.target)} ${preset.unit}`;
  const often = preset.perWeek
    ? amount
      ? tx.t('setup.weeklyAmount', { amount, n: preset.perWeek })
      : tx.t('setup.weekly', { n: preset.perWeek })
    : amount
      ? tx.t('setup.daily', { amount })
      : tx.t('setup.everyDay');
  // A page that is off fills nothing: the habit is then filled by hand.
  const found = linkOf(preset);
  const link = found && sections[LINK_SECTION[found]] ? found : null;
  // The journal has no page of its own: it fills when something is written in it.
  const fills =
    link === 'journal'
      ? tx.t('setup.fillsJournal')
      : link
        ? tx.t('setup.fills', { page: tx.t(`link.${link}`) })
        : null;
  const detail = fills ? `${often} · ${fills}` : often;
  const thumb = categoryThumb(preset.category);

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={on}
      onClick={onClick}
      className="w-full -mx-2 px-2 py-2.5 rounded-md flex items-center gap-3.5 text-left transition-colors duration-1 ease-out hover:bg-surface-sunken/60 active:bg-surface-sunken"
    >
      <span className="w-11 h-11 shrink-0 rounded overflow-hidden bg-surface-sunken">
        {thumb ? (
          <img
            src={thumb}
            alt=""
            width={44}
            height={44}
            className={`w-full h-full object-cover transition-[filter] duration-3 ease-out ${
              on ? '' : 'grayscale opacity-70'
            }`}
          />
        ) : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-sans text-title-sm text-ink">
          {tx.t(`preset.${preset.id}`)}
        </span>
        <span className="block mt-0.5 text-meta text-ink-3 truncate">{detail}</span>
      </span>
      <Tick on={on} />
    </button>
  );
}

/** The calorie plan in figures and one line of pace — or why there is none. */
function PlanSummary({
  plan,
  targetKg,
  targetWeeks,
  tx,
}: {
  plan: Plan | null;
  targetKg: number | null;
  targetWeeks: number | null;
  tx: I18n;
}) {
  const goals = useAppStore((s) => s.data.goals);
  if (!plan) {
    return (
      <p className="text-body text-ink-3 max-w-[56ch]">
        {tx.t('setup.noPlan', { eat: goals.eat })}
      </p>
    );
  }
  const pace =
    plan.kgPerWeek < 0
      ? tx.t('setup.paceLose', { kg: Math.abs(plan.kgPerWeek) })
      : plan.kgPerWeek > 0
        ? tx.t('setup.paceGain', { kg: plan.kgPerWeek })
        : tx.t('setup.paceKeep');
  return (
    <div>
      {/* What to eat, and the grams it splits into. A goal to burn used to sit beside it;
          the owner had it removed (October 2026). */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-md bg-surface shadow-card p-5">
          <p className="font-ui text-label uppercase text-ink-3">{tx.t('setup.eat')}</p>
          <p className="mt-2 flex items-baseline gap-2">
            <span className="figure text-num-xl text-ink">{tx.num(plan.eat)}</span>
            <span className="font-ui text-meta text-ink-3">{tx.t('setup.perDay')}</span>
          </p>
        </div>
        <div className="rounded-md bg-surface shadow-card p-5">
          <p className="font-ui text-label uppercase text-ink-3">{tx.t('setup.macros')}</p>
          <dl className="mt-2 grid grid-cols-3 gap-2">
            {(['protein', 'carbs', 'fat'] as const).map((m) => (
              <div key={m} className="min-w-0">
                <dt className="font-ui text-meta text-ink-3">{tx.t(`macro.${m}`)}</dt>
                <dd className="figure text-num-md text-ink">{tx.num(plan.macros[m])} g</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <p className="mt-5 text-body text-ink-2">
        {tx.t('setup.uses', { tdee: plan.tdee, bmr: plan.bmr })} {pace}
        {plan.weeks !== null && targetKg !== null
          ? ` ${tx.tn('setup.weeks', plan.weeks, { target: targetKg })}`
          : ''}
      </p>
      {/* A date too near is not planned for as asked: the plan says what it would take,
          and what it does instead. */}
      {plan.limited && plan.asked !== null && targetKg !== null && targetWeeks !== null ? (
        <p className="mt-3 rounded-md bg-surface-sunken/70 px-4 py-3 text-body-sm text-ink-2">
          {tx.t(plan.kgPerWeek < 0 ? 'setup.limitedLose' : 'setup.limitedGain', {
            target: targetKg,
            weeks: tx.tn('count.week', targetWeeks),
            asked: plan.asked,
            real: plan.weeks !== null ? tx.tn('count.week', plan.weeks) : '–',
          })}
        </p>
      ) : null}
      <p className="mt-2 text-meta text-ink-4">{tx.t('setup.advice')}</p>
    </div>
  );
}
