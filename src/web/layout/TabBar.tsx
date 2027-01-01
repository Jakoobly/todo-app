import { type MouseEvent, type PointerEvent, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { t } from '../i18n/language.ts';
import { activeIndex, currentOf, entryUnder, type NavigationProps } from './navigation.ts';

/** A finger that moves less than this only taps. */
const slop = 8;

/**
 * Lets a finger pull the selection along the bar. Letting go opens the entry below it. The mouse
 * only clicks.
 */
function useSwipe({ items, path }: NavigationProps) {
  const navigate = useNavigate();
  const startX = useRef<number>(undefined);
  const hasSwiped = useRef(false);
  /** Only counts on the page where it began, so that the new page takes over without a jump. */
  const [swipe, setSwipe] = useState<{ path: string; position: number }>();
  // Otherwise it would count again when the person comes back to that page.
  if (swipe && swipe.path !== path) setSwipe(undefined);

  const positionOf = ({ clientX, currentTarget }: PointerEvent<HTMLElement>) =>
    entryUnder(clientX, currentTarget.getBoundingClientRect(), items.length);

  return {
    position: swipe?.path === path ? swipe.position : undefined,
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        if (!event.isPrimary) return;
        hasSwiped.current = false;
        startX.current = event.pointerType === 'mouse' ? undefined : event.clientX;
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (!event.isPrimary || startX.current === undefined) return;
        if (Math.abs(event.clientX - startX.current) > slop) hasSwiped.current = true;
        if (hasSwiped.current) setSwipe({ path, position: positionOf(event) });
      },
      onPointerUp: (event: PointerEvent<HTMLElement>) => {
        if (!event.isPrimary || startX.current === undefined) return;
        startX.current = undefined;
        if (!hasSwiped.current) return;
        const index = Math.round(positionOf(event));
        const to = items[index]?.to;
        if (!to || to === path) {
          setSwipe(undefined);
          return;
        }
        setSwipe({ path, position: index });
        void navigate(to);
      },
      onPointerCancel: (event: PointerEvent<HTMLElement>) => {
        if (!event.isPrimary) return;
        startX.current = undefined;
        setSwipe(undefined);
      },
      // Some browsers also report a tap after a short swipe. Keys have no `detail`.
      onClickCapture: (event: MouseEvent) => {
        if (!hasSwiped.current || event.detail === 0) return;
        event.preventDefault();
        event.stopPropagation();
      },
    },
  };
}

/** Only symbols. Their names are there for screen readers. */
export function TabBar({ items, path }: NavigationProps) {
  const active = activeIndex(items, path);
  const { position = active, handlers } = useSwipe({ items, path });
  const isMoving = !Number.isInteger(position);
  return (
    <ul
      {...handlers}
      className="glass pointer-events-auto relative isolate mx-auto flex w-54 touch-none rounded-full p-1.25 shadow-float select-none"
    >
      {position >= 0 && (
        <li
          aria-hidden
          role="presentation"
          data-moving={isMoving || undefined}
          className="glide absolute inset-y-1.25 left-1.25 -z-10 w-[calc((100%-0.625rem)/3)] rounded-full bg-subtle"
          style={{ translate: `${position * 100}% 0` }}
        />
      )}
      {items.map(({ to, label, Icon }, index) => (
        <li key={to} className="min-w-0 flex-1">
          <Link
            to={to}
            draggable={false}
            aria-label={t(label)}
            aria-current={currentOf(index === active, path === to)}
            data-lit={index === Math.round(position) || undefined}
            className="no-callout flex min-h-12 items-center justify-center rounded-full text-secondary transition-colors duration-300 data-lit:text-primary"
          >
            <Icon aria-hidden size={24} strokeWidth={1.75} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
