import { useEffect } from 'react';
import { Button, ConfirmButton } from '../../components/ui/Button';
import { Panel } from '../../components/ui/Panel';
import { useI18n } from '../../i18n';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';

/**
 * The habits taken off the wall, with their history kept: Restore puts one back, Delete
 * removes it (asking once). Opened from under the wall on Today; it was a row in Settings
 * until the owner had every page's settings put on its own page (October 2026). Not a
 * habits screen, which stays removed: only the archived are here.
 */
export function ArchivedPanel({ onClose }: { onClose: () => void }) {
  const tx = useI18n();
  const habits = useAppStore((s) => s.data.habits);
  const setArchived = useAppStore((s) => s.setArchived);
  const removeHabit = useAppStore((s) => s.removeHabit);
  const archived = habits.filter((h) => h.archived);

  // The last one restored or deleted leaves nothing to show.
  useEffect(() => {
    if (!archived.length) onClose();
  }, [archived.length, onClose]);

  return (
    <Panel
      title={tx.t('settings.archived')}
      onClose={onClose}
      footer={
        <Button variant="primary" onClick={onClose}>
          {tx.t('common.done')}
        </Button>
      }
    >
      <p className="text-body-sm text-ink-3">{tx.t('settings.archivedBody')}</p>
      <ul className="mt-4 divide-y divide-hairline">
        {archived.map((h) => (
          <li key={h.id} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1 text-body-sm text-ink truncate">{h.name}</span>
            <Button
              size="sm"
              variant="secondary"
              icon="unarchive"
              onClick={() => {
                setArchived(h.id, false);
                toast.done(tx.t('settings.restored', { name: h.name }));
              }}
            >
              {tx.t('settings.restore')}
            </Button>
            <ConfirmButton
              size="sm"
              icon="delete"
              label={tx.t('workout.deleteNamed', { name: h.name })}
              confirm={tx.t('common.delete')}
              onConfirm={() => {
                removeHabit(h.id);
                toast(tx.t('app.habitDeleted', { name: h.name }), 'neutral', 'delete');
              }}
            />
          </li>
        ))}
      </ul>
    </Panel>
  );
}
