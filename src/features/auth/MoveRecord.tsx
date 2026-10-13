import { useMemo, useState } from 'react';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { allUpserts } from '../../db/client';
import type { Table } from '../../db/rows';
import type { AppState } from '../../domain/types';
import { moveLocal } from '../../cloud/open';
import { useI18n } from '../../i18n';
import { AuthError, AuthHeading } from './AuthShell';

/** Every day something was recorded on, across the logs kept by day. */
function daysRecorded(s: AppState): number {
  const days = new Set<string>();
  for (const map of [
    s.logs,
    s.focus,
    s.meals,
    s.weights,
    s.days,
    s.steps,
    s.cycle,
  ] as Record<string, unknown>[]) {
    for (const k of Object.keys(map)) days.add(k);
  }
  for (const w of s.workouts) days.add(w.date);
  return days.size;
}

/**
 * The desktop app's first sign-in, when the account is empty and this computer has a
 * record from before: what it holds, and whether to bring it over. Bringing it over sends
 * every row, reads the account back and checks each table arrived whole; the file on this
 * computer is only read. Starting empty leaves the file too, and Settings can still bring
 * it over later.
 */
export function MoveRecord({
  local,
  uid,
  onDone,
  onFresh,
}: {
  local: AppState;
  uid: string;
  /** Moved and checked: how many rows. */
  onDone: (rows: number) => void;
  onFresh: () => void;
}) {
  const tx = useI18n();
  const [busy, setBusy] = useState<'move' | 'fresh' | null>(null);
  const [error, setError] = useState<{ table?: Table } | null>(null);
  const counts = useMemo(
    () => ({
      habits: local.habits.length,
      days: daysRecorded(local),
      rows: allUpserts(local).length,
    }),
    [local],
  );

  async function move() {
    setBusy('move');
    setError(null);
    const moved = await moveLocal(local, uid);
    if (moved.ok) onDone(moved.rows);
    else {
      setBusy(null);
      setError({ table: moved.table });
    }
  }

  return (
    <div>
      <AuthHeading title={tx.t('move.title')} body={tx.t('move.body')} />
      <ul className="mt-8 rounded-md bg-surface-sunken divide-y divide-hairline">
        {(
          [
            ['checklist', tx.tn('move.habits', counts.habits)],
            ['calendar_month', tx.tn('move.days', counts.days)],
            ['database', tx.tn('move.rows', counts.rows)],
          ] as const
        ).map(([icon, line]) => (
          <li key={icon} className="flex items-center gap-3 px-4 py-3">
            <Icon name={icon} className="text-[18px] text-ink" />
            <span className="text-body text-ink figure">{line}</span>
          </li>
        ))}
      </ul>
      <AuthError
        message={
          error
            ? error.table
              ? tx.t('move.mismatch', { table: error.table })
              : tx.t('move.failed')
            : null
        }
      />
      <Button
        variant="primary"
        size="lg"
        block
        loading={busy === 'move'}
        disabled={busy !== null}
        className="mt-2"
        onClick={() => void move()}
      >
        {tx.t('move.go')}
      </Button>
      <div className="mt-3 flex justify-center">
        <Button
          variant="ghost"
          loading={busy === 'fresh'}
          disabled={busy !== null}
          onClick={() => {
            setBusy('fresh');
            onFresh();
          }}
        >
          {tx.t('move.fresh')}
        </Button>
      </div>
    </div>
  );
}
