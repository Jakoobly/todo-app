import { type KeyboardEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { t } from '../i18n/language.ts';
import { tick } from './motion.ts';
import { hours, minutes, timeAt, wheelPosition } from './time.ts';

/** Height of one line, the same as h-10 below. */
const line = 40;

type ColumnProps = {
  label: string;
  items: string[];
  index: number;
  onChange: (index: number) => void;
};

function Column({ label, items, index, onChange }: ColumnProps) {
  const ref = useRef<HTMLDivElement>(null);
  // Scrolling to a new value also reports positions in between. Only a person may change the time.
  const byHand = useRef(false);
  const reported = useRef(index);

  useLayoutEffect(() => {
    if (reported.current === index) return;
    byHand.current = false;
    reported.current = index;
    ref.current?.scrollTo({ top: index * line, behavior: 'smooth' });
  }, [index]);

  // A closed dialog has no size and cannot be scrolled, so the wheel takes its place once it shows.
  useEffect(() => {
    const column = ref.current;
    if (!column) return undefined;
    const observer = new ResizeObserver(() => {
      if (!byHand.current) column.scrollTo({ top: reported.current * line, behavior: 'instant' });
    });
    observer.observe(column);
    return () => observer.disconnect();
  }, []);

  const select = (next: number) => {
    if (next >= 0 && next < items.length) onChange(next);
  };
  const takeOver = () => {
    byHand.current = true;
  };

  function useKeys(event: KeyboardEvent) {
    const next = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: items.length - 1 }[
      event.key
    ];
    if (next === undefined) return;
    event.preventDefault();
    select(next);
  }

  function readPosition() {
    if (!ref.current || !byHand.current) return;
    const next = Math.max(0, Math.min(items.length - 1, Math.round(ref.current.scrollTop / line)));
    if (next === reported.current) return;
    reported.current = next;
    tick(3);
    onChange(next);
  }

  return (
    <div
      ref={ref}
      data-own-scroll
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- an input cannot be turned like a wheel
      role="spinbutton"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={Number(items[0])}
      aria-valuemax={Number(items.at(-1))}
      aria-valuenow={Number(items[index])}
      aria-valuetext={items[index]}
      onKeyDown={useKeys}
      onTouchStart={takeOver}
      onWheel={takeOver}
      onScroll={readPosition}
      className="wheel-column h-50 w-20 snap-y snap-mandatory rounded-control py-20"
    >
      {items.map((item, position) => (
        // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the arrow keys of the column do the same
        <div
          key={item}
          onClick={() => select(position)}
          className="h-10 cursor-pointer snap-center text-center leading-10"
        >
          {item}
        </div>
      ))}
    </div>
  );
}

type TimeWheelProps = {
  /** "HH:MM" or empty. */
  value: string;
  onChange: (time: string) => void;
};

/** Hours and minutes to turn, in steps of five minutes. */
export function TimeWheel({ value, onChange }: TimeWheelProps) {
  // The suggestion must not wander while the sheet is open.
  const [openedAt] = useState(() => new Date());
  const { hour, minute } = wheelPosition(value, openedAt);

  return (
    <fieldset className="relative isolate flex justify-center gap-2 text-xl tabular-nums before:absolute before:inset-x-0 before:top-20 before:-z-10 before:h-10 before:rounded-control before:bg-subtle">
      <legend className="sr-only">{t('dates.turnStart')}</legend>
      <Column
        label={t('dates.hour')}
        items={hours}
        index={hour}
        onChange={(next) => onChange(timeAt(next, minute))}
      />
      <span aria-hidden className="mt-20 leading-9 font-semibold">
        :
      </span>
      <Column
        label={t('dates.minute')}
        items={minutes}
        index={minute}
        onChange={(next) => onChange(timeAt(hour, next))}
      />
    </fieldset>
  );
}
