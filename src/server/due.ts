import type { Due } from '../shared/due.ts';

type WallTime = Omit<Due, 'end'>;

/**
 * The UTC instant at which a due date is over: the given time, or without a time the start of the
 * following day. A time skipped by daylight saving time moves forward by the skipped hour; a time
 * that occurs twice means the first occurrence.
 */
export function dueInstant(due: WallTime): Date {
  const date = Temporal.PlainDate.from(due.date);
  const zoned = due.time
    ? date.toZonedDateTime({ timeZone: due.timeZone, plainTime: due.time })
    : date.add({ days: 1 }).toZonedDateTime(due.timeZone);
  return new Date(zoned.epochMilliseconds);
}

/** The UTC instant at which a period is over. */
export const endInstant = ({ end, timeZone }: Due): Date | null =>
  end && dueInstant({ ...end, timeZone });

/** Compares instants, because the clock can jump between beginning and end. */
export function isValidPeriod(due: Due): boolean {
  const end = endInstant(due);
  return !end || (due.time !== null && end > dueInstant(due));
}
