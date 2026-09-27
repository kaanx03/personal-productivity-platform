import { motion } from 'motion/react';
import { Button, IconButton } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import { snappy } from '../lib/motion';
import { NAV, type View } from './nav';

type HeaderProps = {
  view: View;
  onNavigate: (view: View) => void;
  onAddHabit: () => void;
  onSettings: () => void;
};

/**
 * The mark, the pages, and the one action.
 *
 * The pages are tabs in the header, not a sidebar: six short words fit across the top of
 * any desktop window, and a sidebar would take a column from every page to show them.
 * The active tab is marked by one surface that slides between them (a shared `layoutId`),
 * so changing page reads as one thing moving rather than two things recolouring.
 *
 * "New habit" appears only on Today — it is Today's action. It sits top right because
 * the sheet it opens travels in from the right edge.
 *
 * The header is opaque, not translucent-and-blurred: a sticky `backdrop-filter` re-blurs
 * whatever is beneath it on every scroll frame (CLAUDE.md, rule 12).
 */
export function Header({ view, onNavigate, onAddHabit, onSettings }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 bg-canvas border-b border-hairline">
      {/* Same container as `main`, so the mark sits directly above the first card. */}
      <div className="h-16 w-full max-w-[1500px] mx-auto px-5 md:px-8 flex items-center gap-3 md:gap-6">
        <motion.button
          type="button"
          onClick={() => onNavigate('today')}
          className="flex items-center gap-2.5 h-10 pr-1 rounded shrink-0"
          aria-label="Aura, today"
          whileHover={{ x: 1 }}
          whileTap={{ scale: 0.97 }}
          transition={snappy}
        >
          <motion.span
            className="w-2.5 h-2.5 rounded-full bg-ink"
            whileHover={{ scale: 1.25 }}
            transition={snappy}
          />
          <span className="hidden sm:inline font-display text-[19px] leading-none tracking-[-0.02em] text-ink">
            Aura
          </span>
        </motion.button>

        <nav aria-label="Pages" className="min-w-0 flex-1 overflow-x-auto no-scrollbar">
          <ul className="flex items-center gap-0.5">
            {NAV.map((item) => {
              const active = item.view === view;
              return (
                <li key={item.view} className="relative">
                  <button
                    type="button"
                    onClick={() => onNavigate(item.view)}
                    aria-current={active ? 'page' : undefined}
                    title={item.label}
                    className={`pressable relative flex items-center gap-2 h-9 px-2.5 lg:px-3 rounded font-sans text-nav ${
                      active ? 'text-ink' : 'text-ink-3 hover:text-ink'
                    }`}
                  >
                    {active ? (
                      <motion.span
                        layoutId="nav-active"
                        className="absolute inset-0 rounded bg-surface-sunken"
                        transition={snappy}
                      />
                    ) : null}
                    <Icon name={item.icon} className="relative text-[18px]" />
                    <span className="relative hidden md:inline">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <IconButton icon="tune" label="Settings" size="md" onClick={onSettings} />
          {view === 'today' ? (
            <Button variant="primary" icon="add" lift={false} onClick={onAddHabit}>
              <span className="hidden sm:inline">New habit</span>
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
