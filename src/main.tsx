import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App';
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

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
