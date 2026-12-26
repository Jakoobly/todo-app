import type { Due } from '../../shared/due.ts';
import { formatDate } from '../i18n/dates.ts';
import { localDate } from '../../shared/urgency.ts';
import { t } from '../i18n/language.ts';

/** Noon keeps the calendar date the same in every time zone of the device. */
const atNoon = (date: string) => new Date(`${date}T12:00:00`);

const inDays = (now: Date, days: number) => {
  const date = new Date(now);
  date.setDate(date.getDate() + days);
  return localDate(date);
};

export const deviceTimeZone = () => new Intl.DateTimeFormat().resolvedOptions().timeZone;

/** "Heute", "Morgen", "Fr., 15. Jan." or, in another year, with the year. */
export function dateText(date: string, now = new Date()): string {
  if (date === inDays(now, 0)) return t('nav.today');
  if (date === inDays(now, 1)) return t('dates.tomorrow');
  if (date === inDays(now, -1)) return t('dates.yesterday');
  const day = atNoon(date);
  return formatDate(day, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(day.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  });
}

export function timeText(
  { date, time, end }: Pick<Due, 'date' | 'time' | 'end'>,
  now = new Date(),
) {
  if (!time) return '';
  if (!end) return time;
  return end.date === date
    ? `${time}–${end.time}`
    : t('dates.period', { start: time, end: `${dateText(end.date, now)}, ${end.time}` });
}

export function dueText(due: Due, now = new Date(), timeZone = deviceTimeZone()): string {
  const parts = [dateText(due.date, now), timeText(due, now)].filter(Boolean);
  // While travelling, "18:00" would otherwise be read as the time of the current place.
  const place = due.time && due.timeZone !== timeZone ? due.timeZone.split('/').at(-1) : undefined;
  return parts.join(', ') + (place ? ` (${place.replaceAll('_', ' ')})` : '');
}
