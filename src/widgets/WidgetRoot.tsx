import { useEffect, type ReactNode } from 'react';
import { MotionConfig } from 'motion/react';
import { IconButton } from '../components/ui/Button';
import { rememberWidgetPosition, type WidgetName } from '../lib/platform';
import { useDarkMode } from '../lib/themePref';
import { WIDGET_LABEL, useWidgetPref } from '../lib/widgetPref';
import { FocusWidget } from './FocusWidget';
import { HabitsWidget } from './HabitsWidget';

/**
 * A desktop widget's window: a small card on a transparent, frameless window that sits
 * below everything else, like something pinned to the desktop.
 *
 * It follows the app's theme, is dragged by its header (`data-tauri-drag-region`) and
 * remembers where it was left. It shows the same record as the main window and changes it
 * only by asking the main window (`widgets/actions.ts`).
 */
export function WidgetRoot({ name }: { name: WidgetName }) {
  const dark = useDarkMode();
  const setOpen = useWidgetPref((s) => s.set);

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'night' : '';
  }, [dark]);

  useEffect(() => {
    document.documentElement.classList.add('widget');
    document.title = `Aura — ${WIDGET_LABEL[name]}`;
    const off = rememberWidgetPosition(name);
    return () => void off.then((f) => f());
  }, [name]);

  return (
    <MotionConfig reducedMotion="never">
      <div className="h-screen w-screen p-1.5">
        <div className="group h-full rounded-lg bg-surface shadow-card flex flex-col overflow-hidden">
          <div
            data-tauri-drag-region
            className="flex items-center justify-between gap-2 pl-4 pr-1.5 pt-1.5 cursor-grab"
          >
            <p data-tauri-drag-region className="font-ui text-label uppercase text-ink-3">
              {WIDGET_LABEL[name]}
            </p>
            <IconButton
              icon="close"
              label={`Close ${WIDGET_LABEL[name]}`}
              size="sm"
              className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100"
              onClick={() => {
                setOpen(name, false);
                if (!('__TAURI_INTERNALS__' in window)) window.close();
              }}
            />
          </div>
          <div className="flex-1 min-h-0 px-4 pb-4">
            <Body name={name} />
          </div>
        </div>
      </div>
    </MotionConfig>
  );
}

function Body({ name }: { name: WidgetName }): ReactNode {
  if (name === 'habits') return <HabitsWidget />;
  return <FocusWidget />;
}
