import { motion } from 'motion/react';
import { Button, IconButton } from '../components/ui/Button';
import { snappy } from '../lib/motion';

type HeaderProps = {
  onHome: () => void;
  onAddHabit: () => void;
  onSettings: () => void;
};

/**
 * A single rule across the top: the mark, and the one action.
 *
 * With a single screen there is nothing to navigate between, so the header carries no
 * tabs — only the thing you press to add a habit. It sits top right because the panel it
 * opens travels in from the right edge, so the sheet appears to come out of the button.
 */
/**
 * The header is opaque, not translucent-and-blurred.
 *
 * A sticky `backdrop-filter` re-blurs whatever is beneath it on every scroll frame; at
 * 12px over a page of photographs it was the most expensive thing on the screen. Solid
 * paper and a hairline separate it just as well.
 */
export function Header({ onHome, onAddHabit, onSettings }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-canvas border-b border-hairline">
      {/* Same container as `main`, so the mark sits directly above the first card. */}
      <div className="h-16 w-full max-w-[1500px] mx-auto px-5 md:px-8 flex items-center gap-4">
        <motion.button
          type="button"
          onClick={onHome}
          className="flex items-center gap-2.5 h-10 pr-2.5 rounded shrink-0"
          aria-label="Aura"
          whileHover={{ x: 1 }}
          whileTap={{ scale: 0.97 }}
          transition={snappy}
        >
          <motion.span
            className="w-2.5 h-2.5 rounded-full bg-ink"
            whileHover={{ scale: 1.25 }}
            transition={snappy}
          />
          <span className="font-display text-[19px] leading-none tracking-[-0.02em] text-ink">
            Aura
          </span>
        </motion.button>

        <div className="flex-1" />

        <div className="flex items-center gap-2 shrink-0">
          <IconButton icon="tune" label="Settings" size="md" onClick={onSettings} />
          <Button variant="primary" icon="add" lift={false} onClick={onAddHabit}>
            New habit
          </Button>
        </div>
      </div>
      <div className="h-px bg-hairline" />
    </header>
  );
}
