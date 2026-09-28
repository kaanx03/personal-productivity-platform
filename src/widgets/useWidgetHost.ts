import { useEffect } from 'react';
import { flush } from '../db/client';
import { isTauri, onAction, onTray, quitApp, type WidgetName } from '../lib/platform';
import { WIDGETS, useWidgetPref } from '../lib/widgetPref';
import { applyAction } from './actions';

/**
 * The main window's side of the desktop: it opens the widgets that were out when the app
 * last ran, carries out their requests, and answers the tray menu — a widget toggled, or
 * Quit, which writes anything pending before the app leaves. Mounted once, in `App`.
 */
export function useWidgetHost(): void {
  useEffect(() => {
    if (!isTauri()) return;
    const { open, set } = useWidgetPref.getState();
    for (const name of WIDGETS) if (open[name]) set(name, true);

    const offs: Promise<() => void>[] = [
      onAction(applyAction),
      onTray((id) => {
        if (id === 'quit') {
          void flush().then(quitApp);
          return;
        }
        if (id.startsWith('widget:')) {
          useWidgetPref.getState().toggle(id.slice('widget:'.length) as WidgetName);
        }
      }),
    ];
    return () => {
      for (const off of offs) void off.then((f) => f());
    };
  }, []);
}
