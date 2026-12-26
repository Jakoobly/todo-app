import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router';

/** `turn` is where the page last changed its direction. */
export type Retreat = { turn: number; away: boolean };

/** Up here the bar is always there. */
const nearTop = 16;
/** How far a page scrolls down until the bar leaves, and back up until it returns. */
const downUntilAway = 24;
const upUntilBack = 8;
/**
 * Browsers keep in view what is being read, and scroll a moment later when something above it
 * changed. Within this time after a change it was not the finger.
 */
const adjustTime = 100;

/** The page got longer or shorter, for example because a completed task above folded away. */
export const resized = ({ away }: Retreat, position: number): Retreat => ({
  turn: position,
  away: away && position > nearTop,
});

/** Whether the bar makes room, after the page has scrolled to a new place. */
export function follow({ turn, away }: Retreat, position: number): Retreat {
  if (position <= nearTop) return { turn: position, away: false };
  const lastTurn = away ? Math.max(turn, position) : Math.min(turn, position);
  const isTurning = away
    ? lastTurn - position >= upUntilBack
    : position - lastTurn >= downUntilAway;
  return isTurning ? { turn: position, away: !away } : { turn: lastTurn, away };
}

/** Phones let a page swing past its ends. Swinging back is no scrolling up. */
function scrollPosition(): number {
  const { scrollHeight, clientHeight } = document.documentElement;
  return Math.max(0, Math.min(scrollY, scrollHeight - clientHeight));
}

/**
 * On phones the navigation leaves while the page scrolls down, and the field for new tasks takes
 * its place. The styles do the moving, see --bar-shift.
 */
export function useRetreat(dock: HTMLElement | null) {
  const { key } = useLocation();

  // Runs anew for every page, so that each one begins with the bar. ScrollRestoration has already
  // been at work by then, and its jump does not count as scrolling.
  useLayoutEffect(() => {
    const frame = dock?.parentElement;
    if (!frame) return undefined;
    const root = document.documentElement;
    let resizedAt = -Infinity;
    let state: Retreat = { turn: scrollPosition(), away: false };

    const show = (next: Retreat) => {
      state = next;
      root.toggleAttribute('data-bar-away', next.away);
    };
    const stay = () => show({ turn: scrollPosition(), away: false });
    // While typing the keyboard decides about the place of the field. A link that was only tapped
    // keeps the focus too, but does not match :focus-visible.
    const isInUse = () => frame.querySelector(':focus-visible') !== null;

    const onScroll = () => {
      if (isInUse()) stay();
      else {
        const change = performance.now() - resizedAt < adjustTime ? resized : follow;
        show(change(state, scrollPosition()));
      }
    };

    const listening = new AbortController();
    const { signal } = listening;
    addEventListener('scroll', onScroll, { signal, passive: true });
    frame.addEventListener('focusin', stay, { signal });
    const observer = new ResizeObserver(() => {
      resizedAt = performance.now();
      show(resized(state, scrollPosition()));
    });
    observer.observe(document.body);
    return () => {
      listening.abort();
      observer.disconnect();
      delete root.dataset.barAway;
    };
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- the key stands for a new page
  }, [dock, key]);
}
