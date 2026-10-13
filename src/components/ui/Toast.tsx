import { forwardRef, useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { TOAST_DURATION, useToast, type ToastItem } from '../../lib/toast';
import { smooth } from '../../lib/motion';
import { Icon } from './Icon';

/** Bottom-centre stack. Enters from below, leaves the way it came, and the stack above
 *  slides down to close the gap rather than jumping. */
export function Toast() {
  const items = useToast((s) => s.items);

  return (
    <div
      role="status"
      aria-live="polite"
      // On a phone, above the page bar at the foot of the screen (and clear of the home bar).
      className="fixed left-1/2 -translate-x-1/2 bottom-[calc(76px+env(safe-area-inset-bottom))] md:bottom-7 z-[60] w-max max-w-[calc(100vw-2rem)] flex flex-col items-center gap-2 pointer-events-none"
    >
      <AnimatePresence mode="popLayout" initial={false}>
        {items.map((item) => (
          <ToastRow key={item.id} item={item} />
        ))}
      </AnimatePresence>
    </div>
  );
}

/** Forwards its ref: `AnimatePresence mode="popLayout"` measures the row it pops. */
const ToastRow = forwardRef<HTMLDivElement, { item: ToastItem }>(function ToastRow({ item }, ref) {
  const dismiss = useToast((s) => s.dismiss);

  useEffect(() => {
    if (item.sticky) return;
    const id = setTimeout(() => dismiss(item.id), TOAST_DURATION);
    return () => clearTimeout(id);
  }, [item.id, item.sticky, dismiss]);

  return (
    <motion.div
      ref={ref}
      layout
      className="flex items-center gap-2.5 h-10 pl-3 pr-4 rounded-md bg-action text-on-action shadow-panel max-w-[90vw]"
      initial={{ opacity: 0, y: 16, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.96, transition: { duration: 0.16 } }}
      transition={smooth}
    >
      {item.icon ? (
        <Icon
          name={item.icon}
          className={`text-[17px] fill-icon ${
            item.tone === 'error'
              ? 'text-danger'
              : item.tone === 'success'
                ? 'text-scale-4'
                : 'text-on-action/70'
          }`}
        />
      ) : null}
      <span className="font-ui text-button text-on-action/95">{item.message}</span>
    </motion.div>
  );
});
