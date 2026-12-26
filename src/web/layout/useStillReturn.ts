import { useLayoutEffect, useRef } from 'react';
import { NavigationType, useLocation, useNavigationType } from 'react-router';

/** Ends everything that has just begun to move. What loads keeps turning, it has no end. */
function finishMotion() {
  for (const animation of document.getAnimations()) {
    if (animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
  }
}

/**
 * The swipe from the edge of the screen already slides the page in, as part of the phone. Moving
 * it again afterwards looks like a flicker, so a page from the history is simply there.
 */
export function useStillReturn() {
  const { key } = useLocation();
  const type = useNavigationType();
  const shownKey = useRef(key);

  useLayoutEffect(() => {
    // The first page also counts as one from the history, but nobody went back to it.
    if (shownKey.current === key) return undefined;
    shownKey.current = key;
    if (type !== NavigationType.Pop) return undefined;
    // Runs before the page is painted, but after everything that reacts to its new place.
    const frame = requestAnimationFrame(finishMotion);
    return () => cancelAnimationFrame(frame);
  }, [key, type]);
}
