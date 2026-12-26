import { ChevronLeft, ChevronRight } from 'lucide-react';
import { type KeyboardEvent, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { weekdayNames } from '../i18n/dates.ts';
import { t } from '../i18n/language.ts';
import { daysOf, longDate, monthOf, monthText, shiftDate, shiftMonth } from './calendar.ts';

type CalendarProps = {
  /** "YYYY-MM-DD" or empty. */
  value: string;
  today: string;
  onChange: (date: string) => void;
};

const steps: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};
const arrow =
  'inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-secondary hover:bg-subtle';

/** One month to tap. The filled circle glides to the chosen day. */
export function Calendar({ value, today, onChange }: CalendarProps) {
  const [month, setMonth] = useState(monthOf(value || today));
  const [shownFor, setShownFor] = useState(value);
  const grid = useRef<HTMLDivElement>(null);

  // A date from outside, such as "Morgen" or the field below, brings its month along.
  if (shownFor !== value) {
    setShownFor(value);
    // While someone types a year, the field reports dates such as 0002-01-05.
    if (value && value >= '1900') setMonth(monthOf(value));
  }

  const { lead, days } = daysOf(month);
  const chosen = days.indexOf(value);
  // Tab reaches one day, the arrow keys the others.
  const reachable =
    days.find((day) => day === value) ?? days.find((day) => day === today) ?? days[0];

  function moveFocus(event: KeyboardEvent<HTMLElement>, day: string) {
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    const next = shiftDate(day, step);
    if (monthOf(next) !== month) flushSync(() => setMonth(monthOf(next)));
    grid.current?.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus();
  }

  return (
    <div>
      <div className="flex items-center justify-between">
        <button
          type="button"
          aria-label={t('dates.previousMonth')}
          onClick={() => setMonth(shiftMonth(month, -1))}
          className={arrow}
        >
          <ChevronLeft aria-hidden size={20} />
        </button>
        <p aria-live="polite" className="font-semibold">
          {monthText(month)}
        </p>
        <button
          type="button"
          aria-label={t('dates.nextMonth')}
          onClick={() => setMonth(shiftMonth(month, 1))}
          className={arrow}
        >
          <ChevronRight aria-hidden size={20} />
        </button>
      </div>
      <div aria-hidden className="grid grid-cols-7 text-center text-sm text-secondary">
        {weekdayNames().map((name) => (
          <span key={name}>{name}</span>
        ))}
      </div>
      <div ref={grid} className="relative isolate mt-1 grid grid-cols-7 tabular-nums">
        {chosen >= 0 && (
          <span
            aria-hidden
            className="glide absolute top-0 left-0 -z-10 grid h-11 w-[calc(100%/7)] place-items-center"
            style={{
              translate: `${((lead + chosen) % 7) * 100}% ${Math.floor((lead + chosen) / 7) * 100}%`,
            }}
          >
            <span className="size-10 rounded-full bg-primary" />
          </span>
        )}
        {days.map((day, index) => (
          <button
            key={day}
            type="button"
            data-day={day}
            aria-label={longDate(day)}
            aria-pressed={day === value}
            aria-current={day === today ? 'date' : undefined}
            tabIndex={day === reachable ? 0 : -1}
            onClick={() => onChange(day)}
            onKeyDown={(event) => moveFocus(event, day)}
            style={index === 0 ? { gridColumnStart: lead + 1 } : undefined}
            className="h-11 cursor-pointer rounded-control text-center transition-colors duration-200 hover:underline aria-pressed:font-semibold aria-pressed:text-canvas aria-[current=date]:font-bold"
          >
            {index + 1}
          </button>
        ))}
      </div>
    </div>
  );
}
