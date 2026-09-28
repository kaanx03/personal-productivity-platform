import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App';
import { boot, widgetName } from './db/boot';
import { WIDGETS } from './lib/widgetPref';
import type { WidgetName } from './lib/platform';
import { WidgetRoot } from './widgets/WidgetRoot';
import { isDarkMode, storedMode, systemPrefersDark } from './lib/themePref';
import { useAppStore } from './store/useAppStore';
import './styles/index.css';

// Development only: `?sample` loads the demo data set, for screenshots and manual checks.
// It is not offered in the app itself.
if (import.meta.env.DEV && new URLSearchParams(location.search).has('sample')) {
  useAppStore.getState().loadSample();
}

// The theme goes on before the first paint, so a dark window never opens white and then
// flips. App keeps it in step from here on.
if (isDarkMode(storedMode(), systemPrefersDark())) document.documentElement.dataset.theme = 'night';

// A window is not a document: reopening the app should show the top of Today, not
// wherever the last session happened to be scrolled to.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

/**
 * The record is loaded before the first render — from SQLite in the desktop app, from
 * `localStorage` in a browser (`db/boot.ts`) — so nothing ever paints the empty state and
 * then jumps. If loading fails the app still opens, on whatever the store holds, and says
 * so in the console rather than showing a blank window.
 */
const isWidget = (w: string): w is WidgetName => (WIDGETS as readonly string[]).includes(w);

async function start() {
  try {
    await boot();
  } catch (e) {
    console.error('Aura: could not load the record', e);
  }
  // A desktop widget's window is the same bundle with `?widget=`; it shows only its card.
  const widget = widgetName();
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      {widget && isWidget(widget) ? <WidgetRoot name={widget} /> : <App />}
    </React.StrictMode>,
  );
}

void start();
