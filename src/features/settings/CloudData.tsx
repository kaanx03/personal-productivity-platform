import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AutoHeight } from '../../components/ui/AutoHeight';
import { Button } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { signOut } from '../../cloud/auth';
import { copyText, parseCopy } from '../../cloud/copy';
import { localRecord } from '../../cloud/open';
import { saveNow, useSaveStatus, type SaveStatus } from '../../cloud/sync';
import { readCopy } from '../../db/client';
import { dkey, today } from '../../domain/dates';
import type { AppState } from '../../domain/types';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { snappy } from '../../lib/motion';
import { isTauri } from '../../lib/platform';
import { toast } from '../../lib/toast';
import { useAppStore } from '../../store/useAppStore';
import { Action } from './DataSection';

const STATUS: Record<SaveStatus, MessageKey> = {
  saved: 'cloud.saved',
  saving: 'cloud.saving',
  failed: 'cloud.failed',
  offline: 'cloud.offlineShort',
};

const STATUS_ICON: Record<SaveStatus, string> = {
  saved: 'cloud_done',
  saving: 'cloud_sync',
  failed: 'cloud_off',
  offline: 'cloud_off',
};

/** What a file that changed nothing says, by why. */
const REFUSED = {
  missing: 'data.missing',
  notACopy: 'data.notACopy',
  empty: 'data.emptyCopy',
  failed: 'data.restoreFailed',
} as const satisfies Record<string, MessageKey>;

/** A copy is a few megabytes at most; a file far larger than that is not one. */
const MAX_COPY_BYTES = 64 * 1024 * 1024;

/** Hands the person a file: the browser's download, the webview's save. */
function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/**
 * Your data, when the record is kept in your account (the desktop app's own section is
 * `DataSection`, for the file on this computer). Where it is and whether every change is
 * saved; a copy saved to a file and opened from one; on the desktop, the record this
 * computer kept before the account. Going back to a copy can be undone until the app is
 * closed: what it replaced is held in memory, never written anywhere on the device.
 */
export function CloudData() {
  const tx = useI18n();
  const status = useSaveStatus((s) => s.status);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ message: string; undo?: AppState } | null>(null);
  const [local, setLocal] = useState<AppState | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void localRecord().then(setLocal);
  }, []);

  /** Puts `state` in place of the record and writes it; `message` says what was done. */
  async function replace(state: AppState, message: string, undoable = true) {
    const before = useAppStore.getState().data;
    setBusy(true);
    useAppStore.setState({ data: state });
    const ok = await saveNow();
    setBusy(false);
    setNote({ message, undo: undoable ? before : undefined });
    if (ok) toast.done(message);
    else toast.fail(tx.t('cloud.notSaved'));
  }

  function save() {
    const name = `aura-${dkey(today())}.json`;
    download(name, copyText(useAppStore.getState().data, new Date()));
    setNote({ message: tx.t('cloud.savedAs', { name }) });
  }

  async function picked(f: File | undefined) {
    if (!f) return;
    if (f.size > MAX_COPY_BYTES) return void toast.fail(tx.t('data.notACopy'));
    // The desktop app's own copies are SQLite files; only the desktop app can read those.
    if (f.name.toLowerCase().endsWith('.db') && isTauri()) {
      setBusy(true);
      const read = await readCopy({ file: new Uint8Array(await f.arrayBuffer()) });
      setBusy(false);
      if (read.status !== 'read') return void toast.fail(tx.t(REFUSED[read.status]));
      return void replace(read.state, tx.t('cloud.restored', { name: f.name }));
    }
    const parsed = parseCopy(await f.text());
    if (parsed.status !== 'read') return void toast.fail(tx.t(REFUSED[parsed.status]));
    await replace(parsed.state, tx.t('cloud.restored', { name: f.name }));
  }

  return (
    <div className="space-y-4">
      {/* Where the record is, and whether what is on screen is in it. */}
      <div className="rounded-md bg-surface-sunken px-4 py-3.5 flex gap-3">
        <Icon name={STATUS_ICON[status]} className="text-[20px] text-ink mt-px" />
        <div className="min-w-0">
          <p className="font-sans text-title-sm text-ink">{tx.t('cloud.kept')}</p>
          <p className="mt-0.5 text-meta text-ink-3" role="status">
            {tx.t('cloud.keptBody')} {tx.t(STATUS[status])}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <Action
          icon="download"
          title={tx.t('cloud.save')}
          hint={tx.t('cloud.saveHint')}
          disabled={busy}
          onClick={save}
        />
        <Action
          icon="upload_file"
          title={tx.t('cloud.open')}
          hint={tx.t('cloud.openHint')}
          disabled={busy}
          onClick={() => picker.current?.click()}
        />
        {/* The system's own file dialog; the input itself is never shown. */}
        <input
          ref={picker}
          type="file"
          accept={isTauri() ? '.json,.db' : '.json,application/json'}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            void picked(f);
          }}
        />
        {local ? (
          <Action
            icon="computer"
            title={tx.t('cloud.bring')}
            hint={tx.t('cloud.bringHint')}
            disabled={busy}
            onClick={() => void replace(local, tx.t('cloud.brought'))}
          />
        ) : null}
      </div>

      <AutoHeight>
        <AnimatePresence initial={false} mode="popLayout">
          {note ? (
            <motion.div
              key={note.message}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={snappy}
              className="flex items-center gap-3 pt-1"
            >
              <Icon name="check_circle" className="text-[18px] text-ink shrink-0" />
              <p className="min-w-0 flex-1 text-body-sm text-ink-2">{note.message}</p>
              {note.undo ? (
                <Button
                  size="sm"
                  variant="secondary"
                  icon="undo"
                  disabled={busy}
                  onClick={() => void replace(note.undo!, tx.t('data.undone'), false)}
                >
                  {tx.t('data.undo')}
                </Button>
              ) : null}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </AutoHeight>
    </div>
  );
}

/** Signing out, here or on every device at once. */
export function AccountActions() {
  const tx = useI18n();
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" icon="logout" onClick={() => void signOut()}>
        {tx.t('auth.signOut')}
      </Button>
      <Button variant="ghost" onClick={() => void signOut('global')}>
        {tx.t('cloud.signOutAll')}
      </Button>
    </div>
  );
}
