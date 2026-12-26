import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { Heading, Order } from '../../shared/lists.ts';
import type { Task } from '../../shared/tasks.ts';
import { errorText } from '../api/client.ts';
import { blockAt, type Line, move, neighboursOf, orderOf } from '../lists/moves.ts';
import { dockHeight } from '../layout/dock.ts';
import { play, tick } from '../ui/motion.ts';
import { showToast } from '../ui/Toast.tsx';
import { applyOrder, taskLines } from './arrange.ts';

/** A finger that rests this long takes the row. Before that, it can still scroll or tap. */
const holdTime = 350;
/** How far a finger may tremble meanwhile. */
const holdSlop = 8;
/** How far the mouse has to go until a click becomes dragging. */
const mouseSlop = 5;
const glideTime = 260;
/** Near the upper and lower edge of the screen the page scrolls along. */
const edge = { size: 90, speed: 14 };

type Span = { top: number; bottom: number };

const movingParts = '[data-row], [data-heading], form';
/** Rows can be mounted anew in another section, so they are known by their task. */
const keyOf = (element: HTMLElement): unknown =>
  element.dataset.row ?? element.dataset.heading ?? element;

/** The rows as they look, in a card of their own that floats above the page. */
function liftOut(rows: HTMLElement[]): HTMLElement {
  const [first] = rows;
  const { left = 0, top = 0, width = 0 } = first?.getBoundingClientRect() ?? {};
  const card = document.createElement('ul');
  card.className = 'rows overflow-hidden rounded-card bg-surface shadow-float';
  card.append(...rows.map((row) => row.cloneNode(true)));
  card.setAttribute('aria-hidden', 'true');
  card.inert = true;
  Object.assign(card.style, {
    position: 'fixed',
    left: `${left}px`,
    top: `${top}px`,
    width: `${width}px`,
    zIndex: '20',
    pointerEvents: 'none',
  });
  document.body.append(card);
  play(card, { scale: [1, 1.02] }, 180);
  return card;
}

type DragOrderOptions = {
  tasks: Task[];
  headings?: Heading[];
  enabled: boolean;
  save: (order: Order) => Promise<unknown>;
};

const noHeadings: Heading[] = [];

/**
 * Lets a person take a row and put it elsewhere, with the mouse at once and with a finger after
 * holding it for a moment. The element with the ref has to contain all rows and headings.
 */
export function useDragOrder({ tasks, headings = noHeadings, enabled, save }: DragOrderOptions) {
  const area = useRef<HTMLDivElement>(null);
  const saving = useRef<Promise<void>>(undefined);
  const dragging = useRef(false);
  /** Counts instead of the order from the server until that has caught up. */
  const [chosen, setChosen] = useState<Order>();
  const shown = chosen ? applyOrder(tasks, chosen) : tasks;

  const readLines = useEffectEvent(() => taskLines(shown, headings));
  const readChosen = useEffectEvent(() => chosen);
  const commit = useEffectEvent((order: Order) => {
    const current: Promise<void> = (saving.current ?? Promise.resolve())
      .then(() => save(order))
      .catch((error: unknown) => showToast({ text: errorText(error) }))
      .then(() => {
        if (saving.current !== current) return;
        saving.current = undefined;
        if (!dragging.current) setChosen(undefined);
      });
    saving.current = current;
  });

  useEffect(() => {
    const root = area.current;
    if (!root || !enabled) return undefined;
    let stop: (() => void) | undefined;

    const parts = () => [...root.querySelectorAll<HTMLElement>(movingParts)];
    const rowOf = (id: string) =>
      root.querySelector<HTMLElement>(`[data-row="${id}"], [data-heading="${id}"]`);

    function drag(id: string, startY: number, signal: AbortSignal) {
      const before = readChosen();
      const first = readLines();
      const block = blockAt(
        first,
        first.findIndex((line) => line.id === id),
      );
      const card = liftOut(block.flatMap((line) => rowOf(line.id) ?? []));
      const home = card.getBoundingClientRect();
      const height = card.offsetHeight;
      let y = startY;
      let frame = 0;
      let animations: Animation[] = [];
      let places = new Map<unknown, Span>();
      let measured = '';

      const markLifted = (lifted: boolean) => {
        for (const line of block) rowOf(line.id)?.toggleAttribute('data-lifted', lifted);
      };
      /** Where everything rests, independent of what is still gliding there. */
      const measure = (lines: Line[]) => {
        for (const animation of animations) animation.cancel();
        animations = [];
        places = new Map(
          parts().map((part) => {
            const { top, bottom } = part.getBoundingClientRect();
            return [keyOf(part), { top: top + scrollY, bottom: bottom + scrollY }];
          }),
        );
        measured = lines.map((line) => line.id).join(' ');
      };
      const show = (order: Order | undefined) => {
        const old = new Map(
          parts().map((part) => [keyOf(part), part.getBoundingClientRect().top + scrollY]),
        );
        flushSync(() => setChosen(order));
        markLifted(true);
        measure(readLines());
        for (const part of parts()) {
          const from = old.get(keyOf(part));
          const to = places.get(keyOf(part))?.top;
          if (from === undefined || to === undefined || Math.abs(from - to) < 1) continue;
          const animation = play(part, { translate: [`0 ${from - to}px`, '0 0'] }, glideTime);
          animation.addEventListener('finish', () => animation.cancel());
          animations.push(animation);
        }
      };

      /** Changes places with a neighbor once the middle of the card has passed its middle. */
      const makeRoom = (lines: Line[]) => {
        const at = lines.findIndex((line) => line.id === id);
        const middle = home.top + (y - startY) + height / 2 + scrollY;
        for (const direction of [-1, 1] as const) {
          const near = neighboursOf(lines, at, direction);
          const top = places.get(near[0]?.id)?.top;
          const bottom = places.get(near.at(-1)?.id)?.bottom;
          if (top === undefined || bottom === undefined) continue;
          const passed = (middle - (top + bottom) / 2) * direction > 0;
          if (passed) {
            show(orderOf(move(lines, id, direction)));
            return;
          }
        }
      };

      const run = () => {
        const lines = readLines();
        // Somebody else deleted or completed the task in the meantime.
        if (!lines.some((line) => line.id === id)) {
          stop?.();
          return;
        }
        if (measured !== lines.map((line) => line.id).join(' ')) {
          markLifted(true);
          measure(lines);
        }
        const above = Math.max(0, edge.size - y);
        const below = Math.max(0, y - (innerHeight - dockHeight() - edge.size));
        const speed = Math.min(1, (below - above) / edge.size) * edge.speed;
        if (speed !== 0) scrollBy({ top: speed, behavior: 'instant' });
        makeRoom(lines);
        frame = requestAnimationFrame(run);
      };

      const end = (keep: boolean) => {
        cancelAnimationFrame(frame);
        dragging.current = false;
        stop = undefined;
        delete document.documentElement.dataset.sorting;
        const order = orderOf(readLines());
        const changed = JSON.stringify(order) !== JSON.stringify(orderOf(first));
        if (keep && changed) commit(order);
        else show(saving.current ? before : undefined);
        const place = places.get(id);
        const target = place ? place.top - scrollY - home.top : 0;
        play(
          card,
          { translate: [card.style.translate || '0 0', `0 ${target}px`], scale: [1.02, 1] },
          glideTime,
        );
        setTimeout(() => {
          card.remove();
          markLifted(false);
        }, glideTime);
      };

      dragging.current = true;
      document.documentElement.dataset.sorting = '';
      stop = () => end(false);
      addEventListener(
        'pointermove',
        (event) => {
          y = event.clientY;
          card.style.translate = `0 ${y - startY}px`;
        },
        { signal },
      );
      addEventListener(
        'keydown',
        (event) => {
          if (event.key === 'Escape') stop?.();
        },
        { signal },
      );
      run();
      return end;
    }

    function press(event: PointerEvent) {
      const target = event.target instanceof Element ? event.target : null;
      const row = target?.closest<HTMLElement>('[data-row]');
      const id = row?.dataset.row;
      if (!target || !id || event.button !== 0 || !event.isPrimary || dragging.current) return;
      const byFinger = event.pointerType !== 'mouse';
      const { clientX, clientY } = event;
      const listening = new AbortController();
      const { signal } = listening;
      let end: ((keep: boolean) => void) | undefined;
      let hold: ReturnType<typeof setTimeout> | undefined;

      const letGo = (keep: boolean) => {
        clearTimeout(hold);
        listening.abort();
        // Escape or a deleted task may have ended it already.
        if (end && dragging.current) end(keep);
      };
      const take = () => {
        end = drag(id, clientY, signal);
        if (byFinger) tick(10);
      };
      if (byFinger) hold = setTimeout(take, holdTime);

      addEventListener(
        'pointermove',
        (moved) => {
          if (end) return;
          const distance = Math.hypot(moved.clientX - clientX, moved.clientY - clientY);
          if (byFinger && distance > holdSlop) letGo(false);
          else if (!byFinger && distance > mouseSlop) take();
        },
        { signal },
      );
      addEventListener(
        'pointerup',
        () => {
          // After a finger, refusing "touchend" already prevents the click.
          if (end && !byFinger) swallowClick();
          letGo(true);
        },
        { signal },
      );
      addEventListener('pointercancel', () => letGo(false), { signal });
      addEventListener('blur', () => letGo(false), { signal });
      // The menu of the browser would take the finger away.
      if (byFinger) addEventListener('contextmenu', (menu) => menu.preventDefault(), { signal });
      if (byFinger) {
        // The row can leave the page while the finger is on it. Then only the target still hears it.
        const keepStill = (touch: Event) => {
          if (end && touch.cancelable) touch.preventDefault();
        };
        const forget = (touch: Event) => {
          keepStill(touch);
          target.removeEventListener('touchmove', keepStill);
          target.removeEventListener('touchend', forget);
          target.removeEventListener('touchcancel', forget);
        };
        target.addEventListener('touchmove', keepStill, { passive: false });
        target.addEventListener('touchend', forget, { passive: false });
        target.addEventListener('touchcancel', forget);
      }
    }

    // Links would otherwise be dragged as an address.
    const refuse = (event: Event) => event.preventDefault();
    // Browsers only wait for an answer to touches where such a listener was there from the start.
    const wait = (event: TouchEvent) => {
      if (dragging.current && event.cancelable) event.preventDefault();
    };
    root.addEventListener('pointerdown', press);
    root.addEventListener('dragstart', refuse);
    root.addEventListener('touchmove', wait, { passive: false });
    return () => {
      stop?.();
      root.removeEventListener('pointerdown', press);
      root.removeEventListener('dragstart', refuse);
      root.removeEventListener('touchmove', wait);
    };
  }, [enabled]);

  return { area, tasks: shown };
}

const swallow = (event: Event) => {
  event.preventDefault();
  event.stopPropagation();
};

/** Letting go of a row is no click on it. */
function swallowClick() {
  addEventListener('click', swallow, { capture: true, once: true });
  setTimeout(() => removeEventListener('click', swallow, { capture: true }));
}
