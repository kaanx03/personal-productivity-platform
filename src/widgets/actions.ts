import { isTauri, sendAction, type WidgetAction } from '../lib/platform';
import { useAppStore } from '../store/useAppStore';

/**
 * Carries out a widget's request on the store. In the desktop app only the main window
 * does this — it is the one that writes the database — so a widget sends the request
 * there (`sendAction`) and sees the result when the record changes. In a browser preview
 * the widget tab applies it itself, and the other tab follows through `localStorage`.
 */
export function applyAction(action: WidgetAction): void {
  const s = useAppStore.getState();
  switch (action.type) {
      break;
    case 'toggleComplete':
      s.toggleComplete(action.habitId);
      break;
    case 'addValue':
      s.addValue(action.habitId, action.delta);
      break;
  }
}

/** What a widget calls. */
export function dispatch(action: WidgetAction): void {
  if (isTauri()) void sendAction(action);
  else applyAction(action);
}
