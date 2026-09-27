import { Icon } from '../components/ui/Icon';
import { NAV, SETTINGS_NAV, type View } from './nav';

type SidebarProps = {
  view: View;
  onNavigate: (view: View) => void;
  onAddHabit: () => void;
  onAddQuit: () => void;
};

export function Sidebar({ view, onNavigate, onAddHabit, onAddQuit }: SidebarProps) {
  return (
    <aside className="hidden lg:flex flex-col justify-between h-[calc(100vh-56px)] sticky top-14 w-60 bg-stone-surface border-r border-stone-border p-5 select-none shrink-0">
      <div className="flex flex-col gap-6">
        <nav className="flex flex-col gap-1 text-label-md uppercase">
          {NAV.map(({ view: v, icon, label }) => {
            const active = view === v;
            return (
              <button
                key={v}
                type="button"
                onClick={() => onNavigate(v)}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 px-3 py-2.5 border-l-2 text-left transition-colors duration-150 ${
                  active
                    ? 'bg-stone-bg text-primary border-primary'
                    : 'border-transparent text-on-surface-variant hover:text-charcoal-ink hover:bg-stone-bg'
                }`}
              >
                <Icon
                  name={icon}
                  className={`text-[18px] ${active ? 'text-primary' : 'text-stone-muted'}`}
                />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={onAddHabit}
            className="w-full py-2 px-3 border border-dashed border-stone-border hover:border-primary text-charcoal-ink hover:text-primary bg-stone-bg/60 rounded text-label-md uppercase flex items-center justify-center gap-2 transition-colors"
          >
            <span className="text-gold-leaf font-bold">+</span>New Habit
          </button>
          <button
            type="button"
            onClick={onAddQuit}
            className="w-full py-2 px-3 border border-dashed border-stone-border hover:border-secondary text-charcoal-ink hover:text-secondary bg-stone-bg/60 rounded text-label-md uppercase flex items-center justify-center gap-2 transition-colors"
          >
            <span className="text-secondary font-bold">+</span>New Quit
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onNavigate(SETTINGS_NAV.view)}
        className={`flex items-center gap-3 px-3 py-2 text-label-md uppercase transition-colors ${
          view === 'settings' ? 'text-primary' : 'text-stone-muted hover:text-charcoal-ink'
        }`}
      >
        <Icon name={SETTINGS_NAV.icon} className="text-[18px]" />
        {SETTINGS_NAV.label}
      </button>
    </aside>
  );
}
