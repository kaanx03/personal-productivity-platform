import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import { IconButton } from './Button';
import { useI18n } from '../../i18n';
import { glide, smooth } from '../../lib/motion';
import { usePhone } from '../../lib/usePhone';

type PanelProps = {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /**
   * False for a sheet that has to be finished: no close button, and neither Escape nor a
   * click on the scrim sends it away. Used for the day that must be closed.
   */
  dismissible?: boolean;
  /** Wider sheet, for writing. */
  wide?: boolean;
  /**
   * Once the sheet has arrived. For content too heavy to build while it travels: the
   * slide is driven on the main thread, so a long first render is a stall in it.
   */
  onOpened?: () => void;
};

/**
 * The sheet habits are created and edited in.
 *
 * Anchored top right and travelling in from the right edge rather than fading in the
 * middle of the screen. The direction matters: the button that opens it is in the top
 * right, so the panel appears to come *out of* what you pressed, and closing sends it
 * back the same way. On a phone it rises from the foot instead, the screen's width, as a
 * phone's sheets do: there the thumb is at the bottom, and so are its buttons.
 *
 * Exit is driven by `AnimatePresence` in the parent, so closing is a real animation
 * rather than an unmount — which is the difference between a sheet and a div that
 * vanished.
 */
export function Panel({
  title,
  onClose,
  children,
  footer,
  dismissible = true,
  wide = false,
  onOpened,
}: PanelProps) {
  const { t } = useI18n();
  const phone = usePhone();
  const panelRef = useRef<HTMLDivElement>(null);
  const returnTo = useRef<HTMLElement | null>(null);
  const opened = useRef(false);

  useEffect(() => {
    returnTo.current = document.activeElement as HTMLElement | null;
    const first = panelRef.current?.querySelector<HTMLElement>('input, textarea, button');
    (first ?? panelRef.current)?.focus({ preventScroll: true });

    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflow;
      returnTo.current?.focus?.();
    };
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (dismissible) onClose();
        return;
      }
      if (e.key !== 'Tab') return;
      const el = panelRef.current;
      if (!el) return;
      const focusable = [
        ...el.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input:not([type=hidden]), select, [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((n) => n.offsetParent !== null);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  });

  // Rendered on <body>, wherever it is opened from. A `fixed` box inside an ancestor with a
  // transform is placed against that ancestor, not the window: the exercise sheet, opened
  // while the workout card was still sliding in, filled only the card, scrim and all, and
  // jumped to the full window when the card came to rest, with the tabs above still live.
  return createPortal(
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      {/* No `backdrop-filter` here. Blurring the whole viewport means the compositor
          re-snapshots and re-blurs a screen full of photographs on every frame of the
          panel's spring, which is exactly what made opening the sheet stutter. Three
          pixels of blur was almost invisible anyway; a slightly deeper scrim does the
          same job for nothing. */}
      <motion.div
        // Promoted to its own layer. A full-viewport element fading in forces everything
        // beneath it to repaint on every frame of the fade unless the compositor can
        // handle the opacity by itself — and beneath it is the whole day.
        style={{ willChange: 'opacity' }}
        className="absolute inset-0 bg-scrim/35"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={smooth}
        onClick={dismissible ? onClose : undefined}
        aria-hidden="true"
      />

      <motion.div
        ref={panelRef}
        tabIndex={-1}
        // On a phone, a sheet risen from the foot, the width of the screen, leaving the top
        // of the page in view (and the notch clear); from `md` up, the card at the right.
        className={`absolute flex flex-col bg-surface shadow-panel overflow-hidden outline-none ${
          phone
            ? 'inset-x-0 bottom-0 top-[max(2.5rem,calc(env(safe-area-inset-top)+0.75rem))] rounded-t-lg'
            : `right-4 top-4 bottom-4 rounded-lg ${
                wide ? 'w-[min(640px,calc(100vw-2rem))]' : 'w-[min(420px,calc(100vw-2rem))]'
              }`
        }`}
        // Translation and opacity only, and the layer is promoted up front.
        //
        // It used to scale as well. Scaling a rounded, `overflow-hidden` box that also
        // carries an 80px-blur shadow makes the compositor re-rasterize the clip and the
        // shadow at every step — measured as a 347 ms frame on first open, with React
        // committing in 0.5 ms and no long task anywhere. None of it was JavaScript.
        style={{ willChange: 'transform, opacity' }}
        initial={phone ? { opacity: 0, y: 60 } : { opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        exit={
          phone
            ? { opacity: 0, y: 60, transition: { duration: 0.18 } }
            : { opacity: 0, x: 40, transition: { duration: 0.18 } }
        }
        transition={glide}
        onAnimationComplete={() => {
          if (opened.current) return;
          opened.current = true;
          onOpened?.();
        }}
      >
        <header className="flex items-center justify-between gap-4 px-6 pt-5 pb-4 shrink-0">
          <h2 className="font-display text-title-md text-ink">{title}</h2>
          {dismissible ? (
            <IconButton icon="close" label={t('common.close')} size="sm" onClick={onClose} />
          ) : null}
        </header>

        <div
          className={`flex-1 overflow-y-auto overscroll-contain px-5 md:px-6 ${
            footer ? 'pb-6' : 'pb-[max(1.5rem,env(safe-area-inset-bottom))]'
          }`}
        >
          {children}
        </div>

        {footer ? (
          <div className="shrink-0 px-5 md:px-6 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-hairline flex justify-end gap-2">
            {footer}
          </div>
        ) : null}
      </motion.div>
    </div>,
    document.body,
  );
}
