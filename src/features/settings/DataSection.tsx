import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AutoHeight } from '../../components/ui/AutoHeight';
import { Button, ConfirmButton } from '../../components/ui/Button';
import { Icon } from '../../components/ui/Icon';
import { addDays, dkey, today as todayFn } from '../../domain/dates';
import { exportRecord, restoreRecord, type RestoreSource, type Restored } from '../../db/client';
import { useI18n, type I18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { snappy } from '../../lib/motion';
import { listCopies, openFolder, type CopyInfo } from '../../lib/platform';
import { toast } from '../../lib/toast';

const BEFORE_RESTORE = 'aura-before-restore.db';

const clockOf = (ms: number): string => new Date(ms).toTimeString().slice(0, 5);

/** `Today at 09:12`, `Yesterday at 23:57`, `Sunday, 4 October at 01:27`; a past year said. */
function whenOf(ms: number, tx: I18n): string {
  const d = new Date(ms);
  const now = todayFn();
  const k = dkey(d);
  const day =
    k === dkey(now)
      ? tx.t('common.today')
      : k === dkey(addDays(now, -1))
        ? tx.t('common.yesterday')
        : d.getFullYear() === now.getFullYear()
          ? tx.longDate(d)
          : `${tx.longDate(d)} ${d.getFullYear()}`;
  return tx.t('data.at', { day, time: clockOf(ms) });
}

/** Where a copy came from, in words. */
const kindOf = (c: CopyInfo, tx: I18n): string =>
  c.folder === 'exports'
    ? tx.t('data.kindSaved')
    : c.name === BEFORE_RESTORE
      ? tx.t('data.kindBefore')
      : tx.t('data.kindDaily');

/**
 * What the last action did, said under the actions until the next one. `final`: restored
 * over a blank record, so there is nothing to undo to.
 */
type Note = { kind: 'saved' | 'restored' | 'final' | 'undone'; message: string };

/** What a restore that changed nothing says, by why. */
const FAILED = {
  missing: 'data.missing',
  notACopy: 'data.notACopy',
  empty: 'data.emptyCopy',
  failed: 'data.restoreFailed',
} as const satisfies Record<Exclude<Restored['status'], 'restored'>, MessageKey>;

/**
 * Your data, in Settings: the part the owner wanted easiest of all (October 2026). The app's
 * promise is that the record is yours and stays on this computer, so this is where that is
 * shown and where everything about it is one press away: save a copy, go back to one, or
 * open one brought from another computer.
 *
 * Going back keeps what it replaces (`backups/aura-before-restore.db`), so the line that
 * says it was done carries an Undo. Nothing restarts: the copy is read and written into the
 * open record (`restoreRecord`), and the pages simply change.
 */
export function DataSection({ dir }: { dir: string }) {
  const tx = useI18n();
  const [copies, setCopies] = useState<CopyInfo[] | null>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const picker = useRef<HTMLInputElement>(null);

  const refresh = () => void listCopies().then(setCopies);
  useEffect(() => {
    void listCopies().then(setCopies);
  }, []);

  const lastDaily = copies?.find((c) => c.folder === 'backups' && c.name !== BEFORE_RESTORE);

  /** Goes back to a copy; `message` is what the line under the actions says once it has. */
  async function restore(source: RestoreSource, message: string, kind: Note['kind']) {
    setBusy(true);
    const result: Restored = await restoreRecord(source);
    setBusy(false);
    if (result.status === 'restored') {
      // Undo only when what was replaced was kept; a blank record is not.
      setNote({ kind: kind === 'restored' && !result.kept ? 'final' : kind, message });
      setOpen(false);
      toast.done(message);
    } else {
      toast.fail(tx.t(FAILED[result.status]));
    }
    // A copy that went missing drops out of the list; a new before-restore copy joins it.
    refresh();
  }

  async function save() {
    setBusy(true);
    const path = await exportRecord();
    setBusy(false);
    if (!path) {
      toast.fail(tx.t('data.saveFailed'));
      return;
    }
    const message = tx.t('data.saved', { name: path.split(/[\\/]/).pop() ?? path });
    setNote({ kind: 'saved', message });
    toast.done(message);
    refresh();
  }

  async function picked(f: File | undefined) {
    if (!f) return;
    const file = new Uint8Array(await f.arrayBuffer());
    await restore({ file }, tx.t('data.restoredFile', { name: f.name }), 'restored');
  }

  return (
    <div className="space-y-4">
      {/* Where the record is and that it is looked after: the promise, said plainly. */}
      <div className="rounded-md bg-surface-sunken px-4 py-3.5 flex gap-3">
        <Icon name="verified_user" className="text-[20px] text-ink mt-px" />
        <div className="min-w-0">
          <p className="font-sans text-title-sm text-ink">{tx.t('data.safe')}</p>
          <p className="mt-0.5 text-meta text-ink-3">
            {lastDaily
              ? tx.t('data.lastCopy', { when: whenOf(lastDaily.modified, tx) })
              : tx.t('data.everyDay')}
          </p>
        </div>
      </div>

      <div className="space-y-2">
        <Action
          icon="download"
          title={tx.t('data.save')}
          hint={tx.t('data.saveHint')}
          disabled={busy}
          onClick={() => void save()}
        />
        <Action
          icon="history"
          title={tx.t('data.back')}
          hint={tx.t('data.backHint')}
          expanded={open}
          disabled={busy}
          onClick={() => {
            if (!open) refresh();
            setOpen(!open);
          }}
        />
        <AutoHeight>
          {open ? (
            <CopyList
              copies={copies}
              busy={busy}
              tx={tx}
              onRestore={(c) =>
                void restore(
                  { folder: c.folder, name: c.name },
                  tx.t('data.restored', { when: whenOf(c.modified, tx) }),
                  'restored',
                )
              }
            />
          ) : null}
        </AutoHeight>
        <Action
          icon="upload_file"
          title={tx.t('data.file')}
          hint={tx.t('data.fileHint')}
          disabled={busy}
          onClick={() => picker.current?.click()}
        />
        {/* The system's own file dialog; the input itself is never shown. */}
        <input
          ref={picker}
          type="file"
          accept=".db"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            void picked(f);
          }}
        />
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
              {note.kind === 'saved' ? (
                <Button size="sm" variant="ghost" onClick={() => void openFolder('exports')}>
                  {tx.t('data.show')}
                </Button>
              ) : note.kind === 'restored' ? (
                // What the restore replaced was kept; going back to it is the undo.
                <Button
                  size="sm"
                  variant="secondary"
                  icon="undo"
                  disabled={busy}
                  onClick={() =>
                    void restore(
                      { folder: 'backups', name: BEFORE_RESTORE },
                      tx.t('data.undone'),
                      'undone',
                    )
                  }
                >
                  {tx.t('data.undo')}
                </Button>
              ) : null}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </AutoHeight>

      {/* The path itself only on hover: it wrapped across two lines in the panel, and the
          folder opening is what anyone needs from it. */}
      <Button
        size="sm"
        variant="ghost"
        icon="folder_open"
        title={dir}
        onClick={() => void openFolder('data')}
      >
        {tx.t('data.openFolder')}
      </Button>
    </div>
  );
}

/**
 * One of the three things this section does: a wide row with its glyph, what it does and a
 * line on what happens. Pressing it changes its colour at once; nothing shrinks, like the
 * setup's answer cards.
 */
export function Action({
  icon,
  title,
  hint,
  expanded,
  disabled,
  onClick,
}: {
  icon: string;
  title: string;
  hint: string;
  expanded?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-expanded={expanded}
      disabled={disabled}
      onClick={onClick}
      className="w-full min-h-[64px] rounded-md px-4 py-3 flex items-center gap-3.5 text-left bg-surface-sunken hover:bg-surface-sunken-hover active:bg-surface-sunken-hover transition-colors duration-1 ease-out disabled:opacity-60 disabled:cursor-wait"
    >
      <span className="grid place-items-center w-9 h-9 shrink-0 rounded-full bg-surface text-ink">
        <Icon name={icon} className="text-[18px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-sans text-title-sm text-ink">{title}</span>
        <span className="block mt-0.5 text-meta text-ink-3">{hint}</span>
      </span>
      <motion.span
        className="grid place-items-center text-ink-3"
        initial={false}
        animate={{ rotate: expanded ? 90 : 0 }}
        transition={snappy}
        aria-hidden="true"
      >
        <Icon name="chevron_right" className="text-[20px]" />
      </motion.span>
    </button>
  );
}

/** The copies there are to go back to, newest first: when, where from, and Restore. */
function CopyList({
  copies,
  busy,
  tx,
  onRestore,
}: {
  copies: CopyInfo[] | null;
  busy: boolean;
  tx: I18n;
  onRestore: (c: CopyInfo) => void;
}) {
  if (copies === null) return null;
  if (!copies.length) {
    return <p className="px-4 py-3 text-body-sm text-ink-3">{tx.t('data.noCopies')}</p>;
  }
  return (
    <ul
      className={`mx-1 my-1 divide-y divide-hairline max-h-[300px] overflow-y-auto scroll-inset transition-opacity duration-1 ${
        busy ? 'opacity-60 pointer-events-none' : ''
      }`}
      aria-busy={busy || undefined}
    >
      {copies.map((c) => {
        const when = whenOf(c.modified, tx);
        return (
          <li key={`${c.folder}/${c.name}`} className="flex items-center gap-3 py-2.5 pl-3 pr-1">
            <span className="min-w-0 flex-1">
              <span className="block text-body-sm text-ink truncate">{when}</span>
              <span className="block text-meta text-ink-3">{kindOf(c, tx)}</span>
            </span>
            <ConfirmButton
              size="sm"
              plain
              icon="history"
              confirm={tx.t('data.yesRestore')}
              onConfirm={() => onRestore(c)}
            >
              {tx.t('data.restore')}
            </ConfirmButton>
          </li>
        );
      })}
    </ul>
  );
}
