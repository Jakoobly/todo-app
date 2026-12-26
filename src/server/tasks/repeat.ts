import { calendarDateSchema, type Due } from '../../shared/due.ts';
import type { Repeat } from '../../shared/repeat.ts';
import { dueInstant, endInstant } from '../due.ts';

type PlainDate = Temporal.PlainDate;

const mondayOf = (date: PlainDate) => date.subtract({ days: date.dayOfWeek - 1 });

/**
 * The first date of the series after the given one. Every date is counted from the anchor and not
 * from its predecessor, so the 31st returns after a short month.
 */
export function dateAfter(repeat: Repeat, anchor: PlainDate, after: PlainDate): PlainDate {
  const { unit, every } = repeat;
  if (unit === 'week') {
    const weekdays = repeat.weekdays.length > 0 ? repeat.weekdays : [anchor.dayOfWeek];
    const firstWeek = mondayOf(anchor);
    let date = after.add({ days: 1 });
    while (
      !weekdays.includes(date.dayOfWeek) ||
      (firstWeek.until(mondayOf(date), { largestUnit: 'days' }).days / 7) % every !== 0
    ) {
      date = date.add({ days: 1 });
    }
    return date;
  }

  const key = `${unit}s` as const;
  let step = Math.max(0, Math.floor(anchor.until(after, { largestUnit: key })[key] / every));
  let date = anchor.add({ [key]: step * every });
  while (Temporal.PlainDate.compare(date, after) <= 0) {
    step += 1;
    date = anchor.add({ [key]: step * every });
  }
  return date;
}

function moveTo(due: Due, date: PlainDate): Due {
  const days = Temporal.PlainDate.from(due.date).until(date, { largestUnit: 'days' }).days;
  const end = due.end && {
    ...due.end,
    date: Temporal.PlainDate.from(due.end.date).add({ days }).toString(),
  };
  return { ...due, date: date.toString(), end };
}

type Finished = { due: Due; repeat: Repeat; anchor: string; completedAt: Date };
type Next = { due: Due; repeat: Repeat; anchor: string };

/** What follows a finished task, or undefined when the series is over. */
export function nextOccurrence({ due, repeat, anchor, completedAt }: Finished): Next | undefined {
  if (repeat.times === 1) return undefined;
  const today = Temporal.Instant.fromEpochMilliseconds(completedAt.getTime())
    .toZonedDateTimeISO(due.timeZone)
    .toPlainDate();

  let next: Due;
  if (repeat.from === 'completion') {
    next = moveTo(due, dateAfter(repeat, today, today));
  } else {
    const start = Temporal.PlainDate.from(anchor);
    const planned = Temporal.PlainDate.from(due.date);
    const yesterday = today.subtract({ days: 1 });
    const isLate = Temporal.PlainDate.compare(planned, yesterday) < 0;
    next = moveTo(due, dateAfter(repeat, start, isLate ? yesterday : planned));
    // Missed dates are skipped, also one from earlier today.
    while ((endInstant(next) ?? dueInstant(next)) <= completedAt) {
      next = moveTo(due, dateAfter(repeat, start, Temporal.PlainDate.from(next.date)));
    }
  }

  // After the last date that a task can have, the series is over as well.
  if (!calendarDateSchema.safeParse(next.end?.date ?? next.date).success) return undefined;
  if (repeat.until !== null && next.date > repeat.until) return undefined;
  return {
    due: next,
    repeat: { ...repeat, times: repeat.times && repeat.times - 1 },
    anchor: repeat.from === 'completion' ? next.date : anchor,
  };
}
