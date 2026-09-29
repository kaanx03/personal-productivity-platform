import { forwardRef, memo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button, ConfirmButton, IconButton } from '../../components/ui/Button';
import { daysFrom, pkey, today as todayFn } from '../../domain/dates';
import { money } from '../../domain/format';
import { quitStats } from '../../domain/quit';
import type { Quit, QuitReset } from '../../domain/types';
import { useI18n, type I18n } from '../../i18n';
import { smooth } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';
import { QuitPanel } from './QuitPanel';

/**
 * What was given up, each counted from the day it stopped.
 *
 * Its own tab and nowhere else — never on Today or in the overview, so a person does not
 * meet it every morning unless they come looking. No reminders either. The page is ink: a
 * run of days is a record, not progress toward a goal, and there are no milestone seals to
 * chase (the old quitting feature had them; the owner had them removed).
 */
function QuitPageInner() {
  const quits = useAppStore((s) => s.data.quits);
  const resets = useAppStore((s) => s.data.quitResets);
  const tx = useI18n();
  const today = todayFn();
  // The sheet: a new one (null) or one to change; closed when undefined.
  const [editing, setEditing] = useState<Quit | null | undefined>(undefined);

  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <p className="font-ui text-label uppercase text-ink-3">
            {tx.t('quit.eyebrow', { date: tx.longDate(today) })}
          </p>
          <h1 className="mt-2 font-display text-display-sm text-ink">
            {headline(quits, resets, today, tx)}
          </h1>
          <p className="mt-2 text-body text-ink-3 max-w-[60ch]">
            {quits.length ? tx.t('quit.body') : tx.t('quit.noneBody')}
          </p>
        </div>
        <Button variant="primary" icon="add" onClick={() => setEditing(null)}>
          {tx.t('quit.add')}
        </Button>
      </header>

      {quits.length ? (
        <div className="relative grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          <AnimatePresence mode="popLayout" initial={false}>
            {quits.map((q) => (
              <QuitCard
                key={q.id}
                quit={q}
                resets={resets}
                today={today}
                onEdit={() => setEditing(q)}
                tx={tx}
              />
            ))}
          </AnimatePresence>
        </div>
      ) : null}

      <AnimatePresence>
        {editing !== undefined ? (
          <QuitPanel
            key={editing?.id ?? 'new'}
            quit={editing}
            onClose={() => setEditing(undefined)}
          />
        ) : null}
      </AnimatePresence>
    </>
  );
}

function headline(quits: Quit[], resets: QuitReset[], today: Date, tx: I18n): string {
  if (!quits.length) return tx.t('quit.none');
  if (quits.length > 1) return tx.t('quit.many', { n: quits.length });
  const q = quits[0];
  const { days } = quitStats(q, resets, today);
  return days
    ? tx.t('quit.single', { days: tx.tn('count.day', days), name: q.name })
    : tx.t('quit.oneFirst', { name: q.name });
}

/**
 * One thing given up: how long now, the longest run, the tries, what was saved, and the
 * slip — two presses, the first arming it. A child of `popLayout`, so it forwards its ref.
 */
const QuitCard = forwardRef<
  HTMLDivElement,
  { quit: Quit; resets: QuitReset[]; today: Date; onEdit: () => void; tx: I18n }
>(function QuitCard({ quit, resets, today, onEdit, tx }, ref) {
  const slipQuit = useAppStore((s) => s.slipQuit);
  const currency = useAppStore((s) => s.data.currency);
  const stats = quitStats(quit, resets, today);
  const facts: [string, string][] = [
    // A first try on its first day has no run yet to call the longest.
    [tx.t('quit.longest'), stats.best ? tx.tn('count.day', stats.best) : '—'],
    [tx.t('quit.tries'), tx.num(stats.tries)],
  ];
  // Whole units: a saving is a round figure, and the cents of a daily cost are noise here.
  if (stats.saved !== null) facts.push([tx.t('quit.saved'), money(stats.saved, currency)]);

  return (
    <motion.div
      ref={ref}
      layout
      className="min-w-0"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={smooth}
    >
      <article
        className="h-full rounded-md bg-surface shadow-card p-6 md:p-7 flex flex-col"
        aria-labelledby={`quit-${quit.id}`}
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <h2 id={`quit-${quit.id}`} className="font-sans text-title-md text-ink truncate">
              {quit.name}
            </h2>
            <p className="mt-0.5 text-meta text-ink-3">
              {tx.t('quit.since', { date: tx.longDate(pkey(quit.since)) })}
            </p>
          </div>
          <IconButton
            icon="edit"
            label={tx.t('quit.editNamed', { name: quit.name })}
            size="sm"
            variant="ghost"
            onClick={onEdit}
          />
        </div>

        <p className="mt-5 flex items-baseline gap-2">
          {stats.days ? (
            <>
              <span className="figure text-num-xl text-ink">{tx.num(stats.days)}</span>
              <span className="font-ui text-meta text-ink-3">
                {tx.tn('quit.daysUnit', stats.days)}
              </span>
            </>
          ) : (
            <span className="font-display text-display-sm text-ink">{tx.t('quit.firstDay')}</span>
          )}
        </p>

        <dl className={`mt-5 grid gap-3 ${facts.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {facts.map(([label, value]) => (
            <div key={label} className="min-w-0 rounded-md bg-surface-sunken/60 px-3.5 py-3">
              <dt className="font-ui text-label uppercase text-ink-3 truncate">{label}</dt>
              <dd className="mt-1 figure text-num-md text-ink truncate">{value}</dd>
            </div>
          ))}
        </dl>

        {/* On every day, the first included: a slip the day a quit began is still a try. */}
        <div className="mt-auto pt-5">
          <ConfirmButton
            size="sm"
            icon="restart_alt"
            confirm={tx.t('quit.slipConfirm')}
            onConfirm={() => {
              const run = slipQuit(quit.id);
              if (!run) return;
              const days = daysFrom(run.started, run.ended);
              toast(
                days
                  ? tx.t('quit.slipDone', { days: tx.tn('count.day', days) })
                  : tx.t('quit.slipFirst'),
                'neutral',
                'restart_alt',
              );
            }}
          >
            {tx.t('quit.slipped')}
          </ConfirmButton>
        </div>
      </article>
    </motion.div>
  );
});

export const QuitPage = memo(QuitPageInner);
