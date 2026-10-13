import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App';
import { isCloud } from './cloud/config';
import { boot } from './db/boot';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { CloudGate, NotConnected } from './features/auth/CloudGate';
import { listenForBack } from './lib/android';
import { isTauri } from './lib/platform';
import { isDarkMode, systemPrefersDark } from './lib/themePref';
import { t } from './i18n';
import { toast } from './lib/toast';
import { useAppStore } from './store/useAppStore';
import './styles/index.css';

// Development only: `?sample` loads the demo data set, for screenshots and manual checks.
// It is not offered in the app itself.
if (import.meta.env.DEV && !isCloud() && new URLSearchParams(location.search).has('sample')) {
  useAppStore.getState().loadSample();
}

// The theme goes on before the first paint, so a dark window never opens white and then
// flips: the system's until the record is open (the theme is kept in it), then the record's
// (`showTheme` below; App keeps it in step from there).
const showTheme = () => {
  const dark = isDarkMode(useAppStore.getState().data.prefs.theme, systemPrefersDark());
  document.documentElement.dataset.theme = dark ? 'night' : '';
};
if (systemPrefersDark()) document.documentElement.dataset.theme = 'night';

// A window is not a document: reopening the app should show the top of Today, not
// wherever the last session happened to be scrolled to.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

// Preferences of removed features are forgotten once rather than left behind: the desktop
// widgets (which were out, and where) and the language choice (the app is English only).
try {
  for (const k of Object.keys(localStorage)) {
    if (k === 'aura.widgets' || k === 'aura.lang' || k.startsWith('aura.widget.pos.')) {
      localStorage.removeItem(k);
    }
  }
} catch {
  // Storage unavailable: there is nothing to forget.
}

// The installed app is not a browser tab. WebView2's own menu (Refresh, Save as, Print) and
// F5 / Ctrl+R would reload the page under the user — an open sheet gone, the last
// quarter-second of changes perhaps unwritten. Text fields keep their menu for copy and paste.
if (import.meta.env.PROD && isTauri()) {
  window.addEventListener('contextmenu', (e) => {
    const el = e.target as HTMLElement | null;
    if (!el?.closest('input, textarea, [contenteditable="true"]')) e.preventDefault();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r')) {
      e.preventDefault();
    }
  });
}

// The Android app's back button closes what is open before it ever leaves the app.
listenForBack();

/**
 * The record is loaded before the first render — from SQLite in the desktop app, from
 * `localStorage` in a browser (`db/boot.ts`) — so nothing ever paints the empty state and
 * then jumps. If loading fails it is tried once more a second later (a file held for a
 * moment at login, by a virus scan say); if it still fails the app opens on whatever the
 * store holds and says so on screen, since nothing entered then can be saved.
 */
async function load(): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await boot();
      return true;
    } catch (e) {
      console.error('Aura: could not load the record', e);
      if (attempt === 0) await new Promise((r) => setTimeout(r, 1000));
    }
  }
  return false;
}

async function start() {
  const root = ReactDOM.createRoot(document.getElementById('root')!);
  // Connected to Supabase: sign-in first, then the record from the account (`src/cloud`).
  if (isCloud()) {
    root.render(
      <React.StrictMode>
        <ErrorBoundary>
          <CloudGate />
        </ErrorBoundary>
      </React.StrictMode>,
    );
    return;
  }
  // A web build is only ever the connected app. Built without its settings it would keep
  // the record in this browser, which the web app must never do: it says so instead.
  if (import.meta.env.PROD && !isTauri()) {
    root.render(<NotConnected />);
    return;
  }
  const loaded = await load();
  if (!loaded && isTauri()) {
    toast.stuck(t('app.loadFailed'));
  }
  showTheme();
  root.render(
    <React.StrictMode>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </React.StrictMode>,
  );
}

void start();
