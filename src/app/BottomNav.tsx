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
 * next. It keeps clear of the home bar (`safe-area-inset-bottom`), and is opaque, never
 * blurred (rule 12).
 *
 * The pill is one box the width of a page's slot, moved along the bar by a transform. It was
 * a shared `layoutId`, and a layout animation has Motion measure every layout element on the
 * screen: each change of page measured the page arriving, which on a slow phone was a fifth
 * of a second of the change (at a sixth of the speed, October 2026). A
 * transform measures nothing.
 */
export function BottomNav({ view, onNavigate }: { view: View; onNavigate: (v: View) => void }) {
  const sections = useAppStore((s) => s.data.sections);
  const { t } = useI18n();
  const items = navFor(sections);
  const index = items.findIndex((item) => item.view === view);
  return (
    <nav
      data-page-bar
      aria-label={t('nav.pages')}
      className="md:hidden fixed inset-x-0 bottom-0 z-40 bg-canvas border-t border-hairline pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="relative flex">
        {/* Laid out as a slot's button is, with the label kept invisible, so the pill sits
            exactly behind the icon. */}
        {index >= 0 ? (
          <motion.li
            aria-hidden="true"
            className="absolute top-0 left-0 h-[58px] flex flex-col items-center justify-center gap-1 pointer-events-none"
            style={{ width: `${100 / items.length}%` }}
            initial={false}
            animate={{ x: `${index * 100}%` }}
            transition={snappy}
          >
            <span className="w-12 h-7 rounded-full bg-surface-sunken" />
            <span className="invisible font-ui text-tab">{t(items[index].label)}</span>
          </motion.li>
        ) : null}
        {items.map((item) => {
          const active = item.view === view;
          return (
            <li key={item.view} className="relative flex-1 min-w-0">
              <button
                type="button"
                onClick={() => onNavigate(item.view)}
                aria-current={active ? 'page' : undefined}
                className={`pressable w-full h-[58px] flex flex-col items-center justify-center gap-1 rounded ${
                  active ? 'text-ink' : 'text-ink-3'
                }`}
              >
                <span className="grid place-items-center w-12 h-7">
                  <Icon name={item.icon} className="text-[21px]" />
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
