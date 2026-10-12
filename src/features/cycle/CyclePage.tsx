import { memo, useState } from 'react';
import { motion } from 'motion/react';
import { Button, IconButton } from '../../components/ui/Button';
import { Segmented } from '../../components/ui/Field';
import { Icon } from '../../components/ui/Icon';
import {
  FLOWS,
  SYMPTOMS,
  cycleNow,
  pastCycles,
  predictedDays,
  type CycleNow,
  type Flow,
} from '../../domain/cycle';
import { WEEK, dkey, pkey, today as todayFn } from '../../domain/dates';
import type { CycleEntry, CycleMap } from '../../domain/types';
import { useI18n, type I18n, type MessageKey } from '../../i18n';
import { stagger } from '../../lib/motion';
import { useAppStore } from '../../store/useAppStore';

/** How long without a logged period before "late" stops being the useful word. */
const LATE_LIMIT = 30;

/**
 * The cycle: where today sits, a calendar of what was logged and what is expected, the
 * day being logged, the averages and the cycles so far.
 *
 * Achromatic like everything that is not progress — a period is not a goal, and a red
 * calendar would borrow the ramp's first step. Flow is ink, heavier for heavier days; what
 * is expected is a dashed outline; spotting is a dot. Each is also said in words: the
 * legend, and every day's name for a screen reader.
 */
function CyclePageInner() {
  const log = useAppStore((s) => s.data.cycle);
  const tx = useI18n();
  const today = todayFn();
  const todayKey = dkey(today);
  const [picked, setPicked] = useState(todayKey);
  const now = cycleNow(log, today);
  const expected = predictedDays(log, today);

  return (
    <>
      <header>
        <p className="font-ui text-label uppercase text-ink-3">
          {tx.t('cycle.eyebrow', { date: tx.longDate(today) })}
        </p>
        <h1 className="mt-2 font-display text-display-sm text-ink">{headline(now, tx)}</h1>
        <p className="mt-2 text-body text-ink-3 max-w-[60ch]">{nextLine(now, tx)}</p>
      </header>

      {/* Side by side only where three months fit beside the day (about 1280 wide); below
          that the day goes under the calendar. */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)] xl:items-start">
        <Calendar
          log={log}
          expected={expected}
          picked={picked}
          todayKey={todayKey}
          onPick={setPicked}
          tx={tx}
        />
        <DayCard
          dateKey={picked}
          isToday={picked === todayKey}
          onBackToday={() => setPicked(todayKey)}
          tx={tx}
        />
      </div>

      {/* Side by side, one height: the history scrolls inside a box the averages size. */}
      <div className="grid gap-5 md:grid-cols-2">
        <Stats now={now} tx={tx} />
        <History log={log} tx={tx} />
      </div>
    </>
  );
}

function headline(now: CycleNow | null, tx: I18n): string {
  if (!now) return tx.t('cycle.none');
  return now.periodDay !== null
    ? tx.t('cycle.periodDay', { n: now.periodDay })
    : tx.t('cycle.day', { n: now.day });
}

function nextLine(now: CycleNow | null, tx: I18n): string {
  if (!now) return tx.t('cycle.noneBody');
  // Weeks past due, the log has most likely stopped — say when it last had a period.
  if (now.late > LATE_LIMIT) return tx.t('cycle.since', { date: tx.longDate(pkey(now.lastStart)) });
  if (now.late > 0) return tx.tn('cycle.late', now.late, { date: tx.longDate(pkey(now.due)) });
  if (now.until === 0) return tx.t('cycle.dueToday');
  return tx.tn('cycle.nextIn', now.until, { date: tx.longDate(pkey(now.next)) });
}

/**
 * Three months — the one before, this one, the next — Monday first. Past days can be
 * picked to log them; days to come only show what is expected.
 */
function Calendar({
  log,
  expected,
  picked,
  todayKey,
  onPick,
  tx,
}: {
  log: CycleMap;
  expected: Set<string>;
  picked: string;
  todayKey: string;
  onPick: (key: string) => void;
  tx: I18n;
}) {
  // How many months back the window has been moved; 0 keeps this month in the middle.
  const [back, setBack] = useState(0);
  const t = pkey(todayKey);
  const months = [-1, 0, 1].map((m) => new Date(t.getFullYear(), t.getMonth() + m - back, 1));

  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7"
      aria-labelledby="cycle-calendar"
    >
      <div className="flex items-center gap-2">
        <h2 id="cycle-calendar" className="font-sans text-title-md text-ink">
          {tx.t('cycle.calendar')}
        </h2>
        <span className="flex-1" />
        <IconButton
          icon="chevron_left"
          label={tx.t('cycle.earlier')}
          size="sm"
          variant="ghost"
          onClick={() => setBack((b) => b + 1)}
        />
        <IconButton
          icon="chevron_right"
          label={tx.t('cycle.later')}
          size="sm"
          variant="ghost"
          disabled={back === 0}
          onClick={() => setBack((b) => Math.max(0, b - 1))}
        />
      </div>

      {/* A month is never narrower than seven 32px days: as many as fit share a row. */}
      <div className="mt-5 grid gap-x-5 gap-y-6 grid-cols-[repeat(auto-fill,minmax(224px,1fr))]">
        {months.map((first, i) => (
          <Month
            key={dkey(first)}
            first={first}
            index={i}
            log={log}
            expected={expected}
            picked={picked}
            todayKey={todayKey}
            onPick={onPick}
            tx={tx}
          />
        ))}
      </div>

      <ul className="mt-6 pt-4 border-t border-hairline flex flex-wrap gap-x-5 gap-y-2 text-meta text-ink-3">
        <li className="flex items-center gap-2">
          <span className="w-3.5 h-3.5 rounded-full bg-ink/60" aria-hidden="true" />
          {tx.t('cycle.legendPeriod')}
        </li>
        <li className="flex items-center gap-2">
          <span className="grid place-items-center w-3.5 h-3.5" aria-hidden="true">
            <span className="w-1.5 h-1.5 rounded-full bg-ink" />
          </span>
          {tx.t('cycle.legendSpotting')}
        </li>
        <li className="flex items-center gap-2">
          <span
            className="w-3.5 h-3.5 rounded-full border border-dashed border-ink-3"
            aria-hidden="true"
          />
          {tx.t('cycle.legendExpected')}
        </li>
      </ul>
    </section>
  );
}

/** Ink, heavier for heavier flow; light enough at the light end that its number still reads. */
const FLOW_FILL: Record<number, number> = { 2: 0.3, 3: 0.6, 4: 0.9 };

function Month({
  first,
  index,
  log,
  expected,
  picked,
  todayKey,
  onPick,
  tx,
}: {
  first: Date;
  index: number;
  log: CycleMap;
  expected: Set<string>;
  picked: string;
  todayKey: string;
  onPick: (key: string) => void;
  tx: I18n;
}) {
  const lead = (first.getDay() + 6) % 7;
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const days = Array.from(
    { length },
    (_, d) => new Date(first.getFullYear(), first.getMonth(), d + 1),
  );

  return (
    <motion.div
      className="min-w-0"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={stagger(index)}
    >
      <p className="font-sans text-title-sm text-ink capitalize">{tx.monthYear(first)}</p>
      <div className="mt-3 grid grid-cols-7 gap-y-1" role="group" aria-label={tx.monthYear(first)}>
        {WEEK.map((w) => (
          <span key={w} className="text-center font-ui text-label text-ink-4" aria-hidden="true">
            {tx.day(w, 'min')}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`lead-${i}`} />
        ))}
        {days.map((d) => {
          const k = dkey(d);
          return (
            <Day
              key={k}
              date={d}
              entry={log[k]}
              expected={expected.has(k)}
              picked={k === picked}
              today={k === todayKey}
              future={k > todayKey}
              onPick={() => onPick(k)}
              tx={tx}
            />
          );
        })}
      </div>
    </motion.div>
  );
}

function Day({
  date,
  entry,
  expected,
  picked,
  today,
  future,
  onPick,
  tx,
}: {
  date: Date;
  entry: CycleEntry | undefined;
  expected: boolean;
  picked: boolean;
  today: boolean;
  future: boolean;
  onPick: () => void;
  tx: I18n;
}) {
  const flow = entry?.flow ?? 0;
  const bleeding = flow >= 2;
  const outlined = expected && !bleeding;
  const name = [
    tx.longDate(date),
    flow ? tx.t(`flow.${flow}`) : null,
    ...(entry?.symptoms ?? []).map((s) => tx.t(`symptom.${s}` as MessageKey)),
    outlined ? tx.t('cycle.expected') : null,
  ]
    .filter(Boolean)
    .join(', ');

  return (
    <button
      type="button"
      disabled={future}
      onClick={onPick}
      aria-label={name}
      aria-pressed={picked}
      title={name}
      className="pressable relative grid place-items-center h-9 rounded-full disabled:cursor-default"
    >
      <span
        className={`relative grid place-items-center w-8 h-8 rounded-full figure text-num-sm transition-colors duration-2 ease-out ${
          bleeding && flow >= 3 ? 'text-on-action' : future ? 'text-ink-4' : 'text-ink'
        } ${today ? 'font-semibold' : ''} ${
          outlined ? 'border border-dashed border-ink-3' : ''
        } ${!bleeding && !outlined && !future ? 'hover:bg-surface-sunken' : ''}`}
        style={{
          backgroundColor: bleeding ? `rgb(var(--c-ink) / ${FLOW_FILL[flow]})` : undefined,
          boxShadow: picked
            ? '0 0 0 2px rgb(var(--c-surface)), 0 0 0 3.5px rgb(var(--c-ink))'
            : today && !bleeding
              ? 'inset 0 0 0 1.5px rgb(var(--c-ink))'
              : undefined,
        }}
      >
        {date.getDate()}
        {flow === 1 ? (
          <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-ink" aria-hidden="true" />
        ) : null}
      </span>
    </button>
  );
}

/** The day being logged: its flow, and whatever else it brought. */
function DayCard({
  dateKey,
  isToday,
  onBackToday,
  tx,
}: {
  dateKey: string;
  isToday: boolean;
  onBackToday: () => void;
  tx: I18n;
}) {
  const entry = useAppStore((s) => s.data.cycle[dateKey]);
  const setCycleDay = useAppStore((s) => s.setCycleDay);
  const flow = entry?.flow ?? 0;

  return (
    <section className="rounded-md bg-surface shadow-card p-6 md:p-7" aria-labelledby="cycle-day">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <h2 id="cycle-day" className="font-sans text-title-md text-ink">
          {isToday ? tx.t('common.today') : tx.longDate(pkey(dateKey))}
        </h2>
        {isToday ? null : (
          <Button size="sm" variant="ghost" icon="today" onClick={onBackToday}>
            {tx.t('cycle.backToday')}
          </Button>
        )}
      </div>

      <p className="mt-5 mb-2 font-ui text-label uppercase text-ink-3">{tx.t('cycle.flow')}</p>
      <Segmented
        label={tx.t('cycle.flow')}
        value={String(flow)}
        onChange={(v) => setCycleDay(dateKey, { flow: Number(v) as Flow })}
        options={FLOWS.map((f) => ({ value: String(f), label: tx.t(`flow.${f}`) }))}
      />

      <p className="mt-6 mb-2 font-ui text-label uppercase text-ink-3">{tx.t('cycle.symptoms')}</p>
      <div className="flex flex-wrap gap-2">
        {SYMPTOMS.map((s) => {
          const on = entry?.symptoms.includes(s) ?? false;
          return (
            <button
              key={s}
              type="button"
              aria-pressed={on}
              onClick={() => setCycleDay(dateKey, { symptom: s })}
              className={`pressable h-8 px-3 rounded flex items-center gap-1.5 font-ui text-button-sm ${
                on
                  ? 'bg-action text-on-action hover:bg-action-hover'
                  : 'bg-surface-sunken text-ink-2 hover:bg-surface-sunken-hover'
              }`}
            >
              <Icon name={on ? 'check' : 'add'} className="text-[14px]" />
              {tx.t(`symptom.${s}`)}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function Stats({ now, tx }: { now: CycleNow | null; tx: I18n }) {
  const stats = now?.stats;
  return (
    <section className="rounded-md bg-surface shadow-card p-6 md:p-7" aria-labelledby="cycle-stats">
      <h2 id="cycle-stats" className="font-sans text-title-md text-ink">
        {tx.t('cycle.statsTitle')}
      </h2>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {(
          [
            ['cycle.avgCycle', stats?.cycle],
            ['cycle.avgPeriod', stats?.period],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-md bg-surface-sunken/60 px-4 py-3.5">
            <p className="font-ui text-label uppercase text-ink-3">{tx.t(label)}</p>
            <p className="mt-1.5 figure text-num-lg text-ink">
              {value !== undefined ? tx.tn('count.day', value) : '–'}
            </p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-body-sm text-ink-2">
        {stats?.measured ? tx.tn('cycle.basedOn', stats.lengths.length) : tx.t('cycle.usual')}
      </p>
      <p className="mt-1.5 text-meta text-ink-4">{tx.t('cycle.advice')}</p>
    </section>
  );
}

function History({ log, tx }: { log: CycleMap; tx: I18n }) {
  const cycles = pastCycles(log);
  return (
    <section
      className="rounded-md bg-surface shadow-card p-6 md:p-7 flex flex-col"
      aria-labelledby="cycle-history"
    >
      <h2 id="cycle-history" className="font-sans text-title-md text-ink">
        {tx.t('cycle.history')}
      </h2>
      {/* The list is placed absolutely, so however many cycles there are, it cannot size
          the card: the card is as tall as the averages beside it, and the list scrolls in
          what is left. Alone on a narrow window, the box keeps a height of its own. */}
      {cycles.length ? (
        <div className="relative mt-3 flex-1 min-h-[180px]">
          <ul className="absolute inset-0 -mr-1 pr-1 overflow-y-auto scroll-inset divide-y divide-hairline">
            {cycles.map(({ period, length }) => (
              <li key={period.start} className="flex items-baseline gap-3 py-2.5">
                <span className="min-w-0 flex-1 text-body-sm text-ink">
                  {tx.longDate(pkey(period.start))}
                </span>
                <span className="text-meta text-ink-3 shrink-0">
                  {tx.tn('count.day', period.days)} ·{' '}
                  {length !== null ? tx.t('cycle.length', { n: length }) : tx.t('cycle.current')}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-3 text-body-sm text-ink-3">{tx.t('cycle.historyEmpty')}</p>
      )}
    </section>
  );
}

export const CyclePage = memo(CyclePageInner);
