import { AnimatePresence, motion } from 'motion/react';
import { Icon } from '../components/ui/Icon';
import { useSaveStatus, type SaveStatus as Status } from '../cloud/sync';
import type { MessageKey } from '../i18n/en';
import { useI18n } from '../i18n';
import { snappy } from '../lib/motion';

const ICON: Record<Status, string> = {
  saved: 'cloud_done',
  saving: 'cloud_sync',
  failed: 'cloud_off',
  offline: 'cloud_off',
};

const SAID: Record<Status, MessageKey> = {
  saved: 'cloud.saved',
  saving: 'cloud.saving',
  failed: 'cloud.failed',
  offline: 'cloud.offlineShort',
};

/**
 * Whether what is on screen is in the account, in the header, always: a cloud with a tick,
 * one syncing, or one struck through while a change waits (failing, or offline). Ink, never
 * a colour; its words are its name and its tooltip. Only when the record is in an account.
 *
 * Read where it stands, never announced. It was a live region, and a screen reader said
 * "Saving…, Every change is saved." after every change. A save that fails and going offline
 * are said by their notices (`toast.stuck`), which are announced.
 */
export function SaveStatus() {
  const status = useSaveStatus((s) => s.status);
  const { t } = useI18n();
  return (
    <span
      title={t(SAID[status])}
      className={`grid place-items-center w-9 h-9 shrink-0 ${
        status === 'saved' ? 'text-ink-3' : 'text-ink'
      }`}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={ICON[status]}
          className="grid place-items-center"
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.7 }}
          transition={snappy}
        >
          <Icon name={ICON[status]} className="text-[20px]" />
        </motion.span>
      </AnimatePresence>
      <span className="sr-only">{t(SAID[status])}</span>
    </span>
  );
}
