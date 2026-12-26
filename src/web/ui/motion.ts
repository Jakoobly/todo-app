import { isPhone } from './screen.ts';

/** The curve of everything that slides, see --ease-glide in styles.css. */
const glide = 'cubic-bezier(0.32, 0.72, 0, 1)';

const prefersStillness = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Timers also run while the tab is hidden. Waiting for an animation would then never end. */
export const wait = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, prefersStillness() ? 0 : ms);
  });

/** Runs an animation and keeps its last frame until it is canceled or the element is gone. */
export const play = (element: Element, frames: PropertyIndexedKeyframes, ms: number) =>
  element.animate(frames, {
    duration: prefersStillness() ? 0 : ms,
    easing: glide,
    fill: 'both',
  });

type Heights = 'open' | 'closed';

/** Height and distance of an element as animation frames, so that its neighbors move along. */
function fold(element: HTMLElement, from: Heights, to: Heights, ms: number): Animation {
  const { marginBlockEnd } = getComputedStyle(element);
  const states = {
    open: { height: `${element.offsetHeight}px`, marginBlockEnd, opacity: 1 },
    closed: { height: '0px', marginBlockEnd: '0px', opacity: 0 },
  };
  return play(
    element,
    {
      height: [states[from].height, states[to].height],
      marginBlockEnd: [states[from].marginBlockEnd, states[to].marginBlockEnd],
      opacity: [states[from].opacity, states[to].opacity],
      overflow: ['clip', 'clip'],
    },
    ms,
  );
}

const foldTime = 340;
/** Long enough to see the check mark being drawn. */
const checkTime = 650;

/** The last row takes its card and its heading along. */
function blockOf(row: HTMLElement): HTMLElement {
  const list = row.parentElement;
  if (!list || list.childElementCount > 1) return row;
  return row.closest<HTMLElement>('[data-folds]') ?? list;
}

/**
 * Lets a completed row fold away before the new data removes it. The answer undoes that, for the
 * case that the row stays after all.
 */
export async function foldAway(row: HTMLElement): Promise<() => void> {
  await wait(checkTime);
  const animation = fold(blockOf(row), 'open', 'closed', foldTime);
  await wait(foldTime);
  // The new data reaches the page a moment later. Until then the row must stay closed.
  return () => setTimeout(() => animation.cancel(), 100);
}

const arriving = new Set<string>();

/** The next row that shows this task unfolds instead of just being there. */
export const announceArrival = (taskId: string) => arriving.add(taskId);

export function unfoldIfNew(row: HTMLElement | null, taskId: string) {
  if (!row || !arriving.delete(taskId)) return;
  const animation = fold(row, 'closed', 'open', foldTime);
  animation.addEventListener('finish', () => {
    animation.cancel();
    if (!isPhone()) return;
    // The field for new tasks stays in place there, while the row can be anywhere in the list.
    const behavior = prefersStillness() ? 'instant' : 'smooth';
    row.scrollIntoView({ block: 'nearest', behavior });
  });
}

/** A short tick in phones that support it. Browsers without it do nothing. */
export const tick = (ms: number) => {
  if ('vibrate' in navigator) navigator.vibrate(ms);
};
