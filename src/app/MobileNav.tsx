import { Icon } from '../components/ui/Icon';
import { NAV, SETTINGS_NAV, type View } from './nav';

type MobileNavProps = {
  view: View;
  onNavigate: (view: View) => void;
};

/** Horizontal scroller that replaces the sidebar below `lg`. */
export function MobileNav({ view, onNavigate }: MobileNavProps) {
  return (
    <nav className="lg:hidden flex overflow-x-auto no-scrollbar gap-1 px-4 py-2 bg-stone-surface border-b border-stone-border">
      {[...NAV, SETTINGS_NAV].map(({ view: v, icon, label }) => {
        const active = view === v;
        return (
          <button
            key={v}
            type="button"
            onClick={() => onNavigate(v)}
            aria-current={active ? 'page' : undefined}
            className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded text-label-md uppercase transition-colors ${
              active
                ? 'bg-azure-deep text-surface-bright'
                : 'text-on-surface-variant hover:bg-stone-bg'
            }`}
          >
            <Icon name={icon} className="text-[16px]" />
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
