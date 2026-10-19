import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '../../components/ui/Button';
import { TextInput } from '../../components/ui/Field';
import { PASSWORD_MAX, deleteAccount } from '../../cloud/auth';
import { useI18n } from '../../i18n';
import type { MessageKey } from '../../i18n/en';
import { smooth, snappy } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { startOver } from '../../store/sample';

/** Spaces at the ends and doubled between words do not count against the sentence. */
const tidy = (s: string): string => s.trim().replace(/\s+/g, ' ');

/**
 * The last thing in Settings: Start over (and, with an account, Delete account), in a
 * red-edged box under a red Danger zone, laid out as GitHub sets apart deleting a repository
 * (the owner's request, October 2026): what it does on the left, the button on the right.
 *
 * These are the actions that ask for more than a second press (`ConfirmButton`): each
 * removes everything. Start over opens the confirmation under it: the sentence to type, a
 * box for it, Cancel, and Yes, start over, which stays off until the sentence is typed
 * exactly (only spaces are forgiven). A copy is still exported first, and nothing is removed
 * if that fails (`startOver`). Delete account asks for the account's password instead, which
 * the server checks (`delete-account`).
 *
 * A confirmation opens as one movement. It first grew with a spring while the field's
 * focus jumped the sheet and a smooth scroll followed a beat later: three movements, and the
 * owner found it laggy. Then it appeared at once, which he found lifeless. Now it unfolds
 * (height and opacity on `smooth`) and, on every frame of it, the sheet scrolls just enough
 * to keep its foot in view (`follow`), so the box and the sheet move together. The field
 * takes focus without scrolling anything. The button fades out but keeps its place, so the
 * words beside it never reflow; Cancel folds the confirmation back up.
 *
 * Red words use `danger-text`, which is lighter at night: the fill red as text on the night
 * surface is about 3:1.
 */
export function DangerZone({
  desktop,
  cloud = false,
  onDone,
}: {
  /** The desktop app's own file: a copy is saved to Documents\Aura first. */
  desktop: boolean;
  /** The record is in the account: removing it removes it on every device. */
  cloud?: boolean;
  onDone: () => void;
}) {
  const tx = useI18n();
  return (
    <section className="pt-8 pb-2" aria-labelledby="danger-zone">
      <h3 id="danger-zone" className="font-sans text-title-md text-danger-text">
        {tx.t('settings.dangerZone')}
      </h3>
      <div className="mt-3 rounded-md border border-danger">
        <StartOver desktop={desktop} cloud={cloud} onDone={onDone} />
        {cloud ? (
          <div className="border-t border-danger/40">
            <DeleteAccount />
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** One action in the box: its words, its button, and the confirmation it unfolds. */
function DangerItem({
  title,
  body,
  action,
  open,
  onOpen,
  opener,
  children,
}: {
  title: string;
  body: string;
  action: string;
  open: boolean;
  onOpen: () => void;
  opener: RefObject<HTMLButtonElement>;
  children: ReactNode;
}) {
  const item = useRef<HTMLDivElement>(null);
  // The sheet's scrolling body, found once the confirmation opens.
  const scroller = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    if (open) scroller.current = scrollerOf(item.current);
  }, [open]);

  /** Each frame of the opening: keeps the item's foot in view, so the sheet moves with it. */
  function follow() {
    const box = item.current;
    const sc = scroller.current;
    if (!box || !sc) return;
    const over = box.getBoundingClientRect().bottom - sc.getBoundingClientRect().bottom;
    if (over > 0) sc.scrollTop += over;
  }

  return (
    <div ref={item}>
      <div className="p-4 flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="font-sans text-title-sm text-ink">{title}</p>
          <p className="mt-1 text-body-sm text-ink-3">{body}</p>
        </div>
        {/* Fades rather than vanishing, and keeps its place so the words never reflow. */}
        <motion.span
          className={`shrink-0 ${open ? 'pointer-events-none' : ''}`}
          initial={false}
          animate={{ opacity: open ? 0 : 1 }}
          transition={snappy}
          aria-hidden={open || undefined}
        >
          <Button
            ref={opener}
            size="sm"
            variant="dangerQuiet"
            aria-expanded={open}
            tabIndex={open ? -1 : undefined}
            onClick={onOpen}
          >
            {action}
          </Button>
        </motion.span>
      </div>

      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            key="confirm"
            className="overflow-hidden"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={smooth}
            onUpdate={follow}
          >
            {children}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function StartOver({
  desktop,
  cloud,
  onDone,
}: {
  desktop: boolean;
  cloud: boolean;
  onDone: () => void;
}) {
  const tx = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const phrase = tx.t('settings.confirmPhrase');
  const matches = tidy(typed) === phrase;

  // The field takes focus without scrolling anything: the sheet follows the box instead.
  useLayoutEffect(() => {
    if (confirming) field.current?.focus({ preventScroll: true });
  }, [confirming]);

  function cancel() {
    setConfirming(false);
    setTyped('');
    // Back on Start over rather than at the top of the sheet.
    opener.current?.focus({ preventScroll: true });
  }

  async function confirm() {
    if (!matches || busy) return;
    setBusy(true);
    const ok = await startOver();
    setBusy(false);
    if (!ok) {
      toast.fail(tx.t('settings.startOverFailed'));
      return;
    }
    onDone();
    toast(tx.t('settings.cleanStart'), 'neutral', 'restart_alt');
  }

  return (
    <DangerItem
      title={tx.t('settings.startOver')}
      body={tx.t(
        cloud
          ? 'settings.startOverBodyCloud'
          : desktop
            ? 'settings.startOverBody'
            : 'settings.startOverBodyWeb',
      )}
      action={tx.t('settings.startOver')}
      open={confirming}
      onOpen={() => setConfirming(true)}
      opener={opener}
    >
      <form
        className="border-t border-danger/40 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void confirm();
        }}
      >
        <p className="text-body-sm text-ink-2">{tx.t('settings.typeToConfirm')}</p>
        <p className="mt-1 font-sans text-title-sm text-ink select-all">{phrase}</p>
        <TextInput
          ref={field}
          className="mt-3"
          value={typed}
          autoComplete="off"
          spellCheck={false}
          aria-label={tx.t('settings.confirmLabel')}
          disabled={busy}
          onChange={(e) => setTyped(e.target.value)}
        />
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" disabled={busy} onClick={cancel}>
            {tx.t('common.cancel')}
          </Button>
          <Button
            type="submit"
            variant="danger"
            icon="delete_forever"
            disabled={!matches}
            loading={busy}
          >
            {tx.t('settings.yesStartOver')}
          </Button>
        </div>
      </form>
    </DangerItem>
  );
}

/**
 * The account and everything in it, on every device, with the account's password. The
 * server checks it, removes the pictures and the account (which takes every row with it),
 * and the app starts again, signed out.
 */
function DeleteAccount() {
  const tx = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    if (confirming) field.current?.focus({ preventScroll: true });
  }, [confirming]);

  function cancel() {
    setConfirming(false);
    setPassword('');
    setError(null);
    opener.current?.focus({ preventScroll: true });
  }

  async function confirm() {
    if (!password || busy) return;
    setBusy(true);
    setError(null);
    const result = await deleteAccount(password);
    // On success the page starts again; only a refusal comes back here.
    if (!result.ok) {
      setBusy(false);
      setError(result.message);
      setPassword('');
    }
  }

  return (
    <DangerItem
      title={tx.t('settings.deleteAccount')}
      body={tx.t('settings.deleteAccountBody')}
      action={tx.t('settings.deleteAccount')}
      open={confirming}
      onOpen={() => setConfirming(true)}
      opener={opener}
    >
      <form
        className="border-t border-danger/40 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void confirm();
        }}
      >
        <p className="text-body-sm text-ink-2">{tx.t('settings.deleteAccountPassword')}</p>
        <TextInput
          ref={field}
          type="password"
          className="mt-3"
          value={password}
          autoComplete="current-password"
          maxLength={PASSWORD_MAX}
          aria-label={tx.t('auth.password')}
          invalid={error !== null}
          disabled={busy}
          onChange={(e) => {
            setPassword(e.target.value);
            setError(null);
          }}
        />
        <p role="alert" className="min-h-[19px] mt-2 text-body-sm text-danger-text">
          {error ? tx.t(error) : ''}
        </p>
        <div className="mt-2 flex justify-end gap-2">
          <Button variant="ghost" disabled={busy} onClick={cancel}>
            {tx.t('common.cancel')}
          </Button>
          <Button
            type="submit"
            variant="danger"
            icon="delete_forever"
            disabled={!password}
            loading={busy}
          >
            {tx.t('settings.yesDeleteAccount')}
          </Button>
        </div>
      </form>
    </DangerItem>
  );
}

/** The nearest ancestor that scrolls: the sheet's body. */
function scrollerOf(el: HTMLElement | null): HTMLElement | null {
  for (let p = el?.parentElement ?? null; p; p = p.parentElement) {
    const { overflowY } = getComputedStyle(p);
    if (overflowY === 'auto' || overflowY === 'scroll') return p;
  }
  return null;
}
