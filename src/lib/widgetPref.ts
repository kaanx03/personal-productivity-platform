import { create } from 'zustand';
import { closeWidget, openWidget, type WidgetName } from './platform';

const KEY = 'aura.widgets';


export const WIDGET_LABEL: Record<WidgetName, string> = {
  habits: "Today's habits",
  focus: 'Focus timer',
};

type Open = Record<WidgetName, boolean>;

const read = (): Open => {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<Open> | null;
    return {
      habits: raw?.habits === true,
      focus: raw?.focus === true,
    };
  } catch {
    return NONE;
  }
};

type Store = {
  open: Open;
  /** Shows or hides a widget on the desktop, and remembers it for the next start. */
  set: (name: WidgetName, on: boolean) => void;
  toggle: (name: WidgetName) => void;
};

/**
 * Which desktop widgets are out. A device preference in `localStorage`, shared by every
 * window of the app — a widget closing itself updates the main window's switches through
 * the `storage` event.
 */
export const useWidgetPref = create<Store>((set, get) => ({
  open: read(),
  set: (name, on) => {
    const open = { ...get().open, [name]: on };
    try {
      localStorage.setItem(KEY, JSON.stringify(open));
    } catch {
      // Not remembered for next time; it still opens now.
    }
    set({ open });
    void (on ? openWidget(name) : closeWidget(name));
  },
  toggle: (name) => get().set(name, !get().open[name]),
}));

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) useWidgetPref.setState({ open: read() });
  });
}
