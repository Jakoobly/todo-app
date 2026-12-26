import './zod.ts';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { watchInstallPrompt } from './pwa/install.ts';
import { watchTabKey } from './ui/tabFocus.ts';
import './styles.css';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

watchInstallPrompt();
watchTabKey();
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  // The app works without it, so a failure only costs the offline page.
  navigator.serviceWorker.register('/sw.js').catch(() => undefined);
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
