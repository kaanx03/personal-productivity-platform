import { motion } from 'motion/react';
import { Button, IconButton } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import { snappy } from '../lib/motion';
import { navFor, type View } from './nav';
import { SaveStatus } from './SaveStatus';
import { isCloud } from '../cloud/config';
import { FocusChip } from '../features/focus/FocusChip';
import { useDarkMode, useThemeMode } from '../lib/themePref';
import { usePhone } from '../lib/usePhone';
import { useI18n } from '../i18n';
import { useAppStore } from '../store/useAppStore';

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
 * the sheet it opens travels in from the right edge. On a phone it is on the page instead.
 *
 * The header is opaque, not translucent-and-blurred: a sticky `backdrop-filter` re-blurs
 * whatever is beneath it on every scroll frame (CLAUDE.md, rule 12).
 */
export function Header({ view, onNavigate, onAddHabit, onSettings }: HeaderProps) {
  const sections = useAppStore((s) => s.data.sections);
  const { t } = useI18n();
  const phone = usePhone();
  return (
    <header
      data-app-header
      className="sticky top-0 z-40 bg-canvas border-b border-hairline transition-colors duration-3 ease-out pt-[env(safe-area-inset-top)]"
    >
      {/* Same container as `main`, so the mark sits directly above the first card. */}
      <div className="h-14 md:h-16 w-full max-w-[1500px] mx-auto px-4 md:px-8 flex items-center gap-2 md:gap-6">
        <motion.button
          type="button"
          onClick={() => onNavigate('today')}
          className="flex items-center gap-2.5 h-10 pr-1 rounded shrink-0"
          aria-label={t('header.home')}
          whileTap={{ scale: 0.97 }}
          transition={snappy}
        >
          <span className="w-2.5 h-2.5 rounded-full bg-ink" />
          <span className="font-display text-[19px] leading-none tracking-[-0.02em] text-ink">
            Aura
          </span>
        </motion.button>

        {/* On a phone the pages are a bar at the foot (`BottomNav`); this space stays. */}
        <span className="flex-1 md:hidden" aria-hidden="true" />

        {/* The tabs scroll sideways when there are more than fit — and a scroller clips on
            both axes, which cut the focus halo to two brackets either side of a tab. The
            padding gives the halo its 4px back; the negative margin keeps the layout.
            Not drawn at all on a phone: hidden there, they still slid their pill to every
            page opened, and a shared-layout slide has Motion measure the whole arriving
            page (a tenth of a second of each change on a slow phone). */}
        {phone ? null : (
          <nav
            aria-label={t('nav.pages')}
            className="hidden md:block min-w-0 flex-1 overflow-x-auto no-scrollbar -m-1 p-1"
          >
            <ul className="flex items-center gap-0.5">
              {navFor(sections).map((item) => {
                const active = item.view === view;
                return (
                  <li key={item.view} className="relative">
                    <button
                      type="button"
                      onClick={() => onNavigate(item.view)}
                      aria-current={active ? 'page' : undefined}
                      title={t(item.label)}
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
                      <span className="relative hidden md:inline">{t(item.label)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <FocusChip
            hidden={view === 'study' || !sections.study}
            onOpen={() => onNavigate('study')}
          />
          {isCloud() ? <SaveStatus /> : null}
          <ThemeToggle />
          <IconButton icon="tune" label={t('header.settings')} size="md" onClick={onSettings} />
          {/* Not on a phone: the header there is the same on every page, and a swipe from
              Today moved its buttons along by this one's width (the owner, October 2026).
              Today has its own, under the wall. Its words go on a small window, so its name
              is given outright. */}
          {view === 'today' && !phone ? (
            <Button
              variant="primary"
              icon="add"
              aria-label={t('header.newHabit')}
              onClick={onAddHabit}
            >
              <span className="hidden sm:inline">{t('header.newHabit')}</span>
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}

/**
 * One press between light and dark. From "follow the system" it picks the opposite of what
 * is showing, so the press always visibly does something; Settings can set it back to
 * following the system.
 */
function ThemeToggle() {
  const dark = useDarkMode();
  const setMode = useThemeMode((s) => s.set);
  const { t } = useI18n();
  return (
    <IconButton
      icon={dark ? 'light_mode' : 'dark_mode'}
      label={dark ? t('header.toLight') : t('header.toDark')}
      size="md"
      onClick={() => setMode(dark ? 'light' : 'dark')}
    />
  );
}
