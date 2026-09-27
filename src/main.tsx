import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './app/App';
import { useAppStore } from './store/useAppStore';
import './styles/index.css';

// Development only: `?sample` loads the demo data set, for screenshots and manual checks.
// It is not offered in the app itself.
if (import.meta.env.DEV && new URLSearchParams(location.search).has('sample')) {
  useAppStore.getState().loadSample();
}

// A window is not a document: reopening the app should show the top of Today, not
// wherever the last session happened to be scrolled to.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
