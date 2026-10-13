import { motion } from 'motion/react';
import { Icon } from '../components/ui/Icon';
import { useI18n } from '../i18n';
import { snappy } from '../lib/motion';
import { useAppStore } from '../store/useAppStore';
import { navFor, type View } from './nav';

/**
 * The pages on a phone: a bar at the foot of the screen, where a thumb reaches, in place of
 * the header's tabs (which the header keeps from `md` up). Every page in use, each an icon
 * with its name under it, sharing the width; the one open sits on a pill that slides to the
 * next (a shared `layoutId`), as the header's surface does. It keeps clear of the home bar
 * (`safe-area-inset-bottom`), and is opaque, never blurred (rule 12).
 */
export function BottomNav({ view, onNavigate }: { view: View; onNavigate: (v: View) => void }) {
  const sections = useAppStore((s) => s.data.sections);
  const { t } = useI18n();
  return (
    <nav
      aria-label={t('nav.pages')}
      className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-canvas border-t border-hairline pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="flex">
        {navFor(sections).map((item) => {
          const active = item.view === view;
          return (
            <li key={item.view} className="flex-1 min-w-0">
              <button
                type="button"
                onClick={() => onNavigate(item.view)}
                aria-current={active ? 'page' : undefined}
                className={`pressable w-full h-[58px] flex flex-col items-center justify-center gap-1 rounded ${
                  active ? 'text-ink' : 'text-ink-3'
                }`}
              >
                <span className="relative grid place-items-center w-12 h-7">
                  {active ? (
                    <motion.span
                      layoutId="bottom-nav-active"
                      className="absolute inset-0 rounded-full bg-surface-sunken"
                      transition={snappy}
                    />
                  ) : null}
                  <Icon name={item.icon} className="relative text-[21px]" />
                </span>
                <span className="max-w-full truncate font-ui text-tab">{t(item.label)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
