import { createContext, useLayoutEffect, useSyncExternalStore } from 'react';
import { isPhone } from '../ui/screen.ts';

/** The place right above the floating navigation of phones, for what a page wants to keep there. */
export const DockContext = createContext<HTMLElement | null>(null);

function subscribe(listener: () => void) {
  addEventListener('resize', listener);
  return () => removeEventListener('resize', listener);
}

export const useIsPhone = () => useSyncExternalStore(subscribe, isPhone);

/** How much of the lower edge the dock takes, on top of the navigation. */
export const dockHeight = () =>
  Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--dock')) || 0;

/** The field and the gap below it. The styles know this height, see --dock there. */
const usualHeight = 64;

/**
 * Phones lay the keyboard over the page without telling the layout, so the field would vanish
 * behind it. While somebody types in the dock, it moves up to the edge of the keyboard. The page
 * learns through --dock-extra how much more space than usual it has to leave free.
 */
function keepInSight(dock: HTMLElement): () => void {
  const root = document.documentElement;
  const view = window.visualViewport;

  /** How much of the lower edge of the screen is behind the keyboard. */
  const covered = () => {
    // A page that is zoomed in is also cut off at the bottom, but not by a keyboard.
    if (!view || view.scale > 1.01 || !dock.contains(document.activeElement)) return 0;
    const bottom = dock.parentElement?.getBoundingClientRect().bottom ?? 0;
    return bottom - (view.offsetTop + view.height);
  };
  const place = () => {
    const frameHeight = dock.parentElement?.offsetHeight ?? 0;
    const belowDock = frameHeight - dock.offsetTop - dock.offsetHeight;
    const lift = Math.max(0, Math.round(covered() - belowDock));
    root.style.setProperty('--dock-lift', `${lift}px`);
    const extra = Math.max(0, dock.offsetHeight + lift - usualHeight);
    root.style.setProperty('--dock-extra', `${extra}px`);
  };

  const listening = new AbortController();
  const { signal } = listening;
  view?.addEventListener('resize', place, { signal });
  view?.addEventListener('scroll', place, { signal });
  dock.addEventListener('focusin', place, { signal });
  dock.addEventListener('focusout', place, { signal });
  // Also reports the size right at the start and when a page brings or takes its field.
  const observer = new ResizeObserver(place);
  observer.observe(dock);
  return () => {
    listening.abort();
    observer.disconnect();
    root.style.removeProperty('--dock-extra');
    root.style.removeProperty('--dock-lift');
  };
}

export function useDock(dock: HTMLElement | null) {
  useLayoutEffect(() => (dock ? keepInSight(dock) : undefined), [dock]);
}
