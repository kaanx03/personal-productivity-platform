import { useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button } from '../../components/ui/Button';
import { TextInput } from '../../components/ui/Field';
import { useI18n } from '../../i18n';
import { smooth, snappy } from '../../lib/motion';
import { toast } from '../../lib/toast';
import { startOver } from '../../store/sample';

/** Spaces at the ends and doubled between words do not count against the sentence. */
const tidy = (s: string): string => s.trim().replace(/\s+/g, ' ');

/**
 * The last thing in Settings: Start over, in a red-edged box under a red Danger zone, laid
 * out as GitHub sets apart deleting a repository (the owner's request, October 2026): what
 * it does on the left, the button on the right.
 *
 * It is the one action that asks for more than a second press (`ConfirmButton`): it removes
 * everything. Start over opens the confirmation under it: the sentence to type, a box for
 * it, Cancel, and Yes, start over, which stays off until the sentence is typed exactly
 * (only spaces are forgiven). A copy is still exported first, and nothing is removed if
 * that fails (`startOver`).
 *
 * The confirmation opens as one movement. It first grew with a spring while the field's
 * focus jumped the sheet and a smooth scroll followed a beat later: three movements, and the
 * owner found it laggy. Then it appeared at once, which he found lifeless. Now it unfolds
 * (height and opacity on `smooth`) and, on every frame of it, the sheet scrolls just enough
 * to keep the box's foot in view (`follow`), so the box and the sheet move together. The
 * field takes focus without scrolling anything. Start over fades out but keeps its place,
 * so the words beside it never reflow; Cancel folds the confirmation back up.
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
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const zone = useRef<HTMLElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  // The sheet's scrolling body, found once the confirmation opens.
  const scroller = useRef<HTMLElement | null>(null);
  const phrase = tx.t('settings.confirmPhrase');
  const matches = tidy(typed) === phrase;

  // The field takes focus without scrolling anything: the sheet follows the box instead.
  useLayoutEffect(() => {
    if (!confirming) return;
    scroller.current = scrollerOf(zone.current);
    field.current?.focus({ preventScroll: true });
  }, [confirming]);

  /** Each frame of the opening: keeps the box's foot in view, so the sheet moves with it. */
  function follow() {
    const box = zone.current;
    const sc = scroller.current;
    if (!box || !sc) return;
    const over = box.getBoundingClientRect().bottom - sc.getBoundingClientRect().bottom;
    if (over > 0) sc.scrollTop += over;
  }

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
    <section ref={zone} className="pt-8 pb-2" aria-labelledby="danger-zone">
      <h3 id="danger-zone" className="font-sans text-title-md text-danger-text">
        {tx.t('settings.dangerZone')}
      </h3>
      <div className="mt-3 rounded-md border border-danger">
        <div className="p-4 flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <p className="font-sans text-title-sm text-ink">{tx.t('settings.startOver')}</p>
            <p className="mt-1 text-body-sm text-ink-3">
              {tx.t(
                cloud
                  ? 'settings.startOverBodyCloud'
                  : desktop
                    ? 'settings.startOverBody'
                    : 'settings.startOverBodyWeb',
              )}
            </p>
          </div>
          {/* Fades rather than vanishing, and keeps its place so the words never reflow. */}
          <motion.span
            className={`shrink-0 ${confirming ? 'pointer-events-none' : ''}`}
            initial={false}
            animate={{ opacity: confirming ? 0 : 1 }}
            transition={snappy}
            aria-hidden={confirming || undefined}
          >
            <Button
              ref={opener}
              size="sm"
              variant="dangerQuiet"
              aria-expanded={confirming}
              tabIndex={confirming ? -1 : undefined}
              onClick={() => setConfirming(true)}
            >
              {tx.t('settings.startOver')}
            </Button>
          </motion.span>
        </div>

        <AnimatePresence initial={false}>
          {confirming ? (
            <motion.div
              key="confirm"
              className="overflow-hidden"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={smooth}
              onUpdate={follow}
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
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </section>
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
