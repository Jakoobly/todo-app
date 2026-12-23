import { useSyncExternalStore } from 'react';

/** Chromium only, therefore missing from the TypeScript DOM types. */
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let promptEvent: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function setPromptEvent(event: BeforeInstallPromptEvent | null) {
  promptEvent = event;
  for (const listener of listeners) listener();
}

/** Must run at startup, because the browser offers the installation only once and early. */
export function watchInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    setPromptEvent(event as BeforeInstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => setPromptEvent(null));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useInstallPrompt(): (() => Promise<void>) | null {
  const event = useSyncExternalStore(subscribe, () => promptEvent);
  if (!event) return null;
  return async () => {
    await event.prompt();
    setPromptEvent(null); // An event can only be used once.
  };
}

export const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches;

/** iPads report themselves as a Mac, but only they have a touch screen. */
export const isAppleMobile = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
