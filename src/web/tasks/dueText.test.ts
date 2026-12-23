import { expect, it } from 'vitest';
import { dueText } from './dueText.ts';

const now = new Date('2026-12-31T20:00:00');
const timeZone = 'Europe/Berlin';
const text = (date: string, time: string | null = null, end: [string, string] | null = null) =>
  dueText({ date, time, timeZone, end: end && { date: end[0], time: end[1] } }, now, timeZone);

it('names near days and adds the year only when it differs', () => {
  expect(text('2026-12-30')).toBe('Gestern');
  expect(text('2026-12-31', '18:00')).toBe('Heute, 18:00');
  expect(text('2027-01-01')).toBe('Morgen');
  expect(text('2026-11-02')).toBe('Mo., 2. Nov.');
  expect(text('2027-01-15')).toBe('Fr., 15. Jan. 2027');
});

it('shows periods, also over midnight', () => {
  expect(text('2026-12-31', '18:00', ['2026-12-31', '19:30'])).toBe('Heute, 18:00–19:30');
  expect(text('2026-12-31', '22:00', ['2027-01-01', '01:00'])).toBe(
    'Heute, 22:00 bis Morgen, 01:00',
  );
});

it('names the place of the time zone while travelling', () => {
  const due = { date: '2026-12-31', time: '18:00', timeZone, end: null };
  expect(dueText(due, now, 'America/New_York')).toBe('Heute, 18:00 (Berlin)');
  expect(dueText({ ...due, time: null }, now, 'America/New_York')).toBe('Heute');
});
