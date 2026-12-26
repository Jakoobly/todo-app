import { describe, expect, it } from 'vitest';
import { type Repeat, repeatSchema } from '../../shared/repeat.ts';
import { nextOccurrence } from './repeat.ts';

const timeZone = 'Europe/Berlin';
const base: Repeat = {
  unit: 'day',
  every: 1,
  weekdays: [],
  from: 'due',
  until: null,
  times: null,
};

type Case = { date: string; time?: string; done: string; anchor?: string };

/** Checks a task off at the given moment (UTC) and returns the next date. */
function next(repeat: Partial<Repeat>, { date, time, done, anchor = date }: Case) {
  return nextOccurrence({
    due: { date, time: time ?? null, timeZone, end: null },
    repeat: { ...base, ...repeat },
    anchor,
    completedAt: new Date(done),
  });
}
const dateOf = (repeat: Partial<Repeat>, input: Case) => next(repeat, input)?.due.date;

/** Checks every task off on its day and collects the dates. */
function series(repeat: Partial<Repeat>, date: string, length: number) {
  const dates = [date];
  while (dates.length < length) {
    const last = dates.at(-1) ?? '';
    dates.push(dateOf(repeat, { date: last, done: `${last}T10:00Z`, anchor: date }) ?? 'end');
  }
  return dates;
}

describe('nextOccurrence', () => {
  it('uses the last day of short months and returns to the 31st', () => {
    expect(series({ unit: 'month' }, '2027-01-31', 5)).toEqual([
      '2027-01-31',
      '2027-02-28',
      '2027-03-31',
      '2027-04-30',
      '2027-05-31',
    ]);
  });

  it('returns to the 29th of February in leap years', () => {
    expect(series({ unit: 'year' }, '2028-02-29', 5)).toEqual([
      '2028-02-29',
      '2029-02-28',
      '2030-02-28',
      '2031-02-28',
      '2032-02-29',
    ]);
  });

  it('knows several weekdays and every second week', () => {
    // 2027-01-05 is a Tuesday.
    expect(series({ unit: 'week', every: 2 }, '2027-01-05', 3)).toEqual([
      '2027-01-05',
      '2027-01-19',
      '2027-02-02',
    ]);
    expect(series({ unit: 'week', every: 2, weekdays: [2, 5] }, '2027-01-05', 4)).toEqual([
      '2027-01-05',
      '2027-01-08',
      '2027-01-19',
      '2027-01-22',
    ]);
  });

  it('keeps the clock time when daylight saving time begins', () => {
    const result = next({}, { date: '2027-03-27', time: '18:00', done: '2027-03-27T17:30Z' });
    expect(result?.due).toMatchObject({ date: '2027-03-28', time: '18:00', timeZone });
  });

  it('moves the end of a period along', () => {
    const due = {
      date: '2027-01-05',
      time: '22:00',
      timeZone,
      end: { date: '2027-01-06', time: '01:00' },
    };
    const completedAt = new Date('2027-01-06T08:00Z');
    const result = nextOccurrence({ due, repeat: base, anchor: due.date, completedAt });
    expect(result?.due).toMatchObject({ date: '2027-01-06', end: { date: '2027-01-07' } });
  });

  it('skips missed dates but keeps the rhythm when it counts from the date', () => {
    const weekly = { unit: 'week' as const };
    // Due on Tuesday, done on Thursday two weeks later.
    expect(dateOf(weekly, { date: '2027-01-05', done: '2027-01-21T10:00Z' })).toBe('2027-01-26');
    // Today's date still counts, unless its time has passed.
    expect(dateOf({}, { date: '2027-01-05', done: '2027-01-08T10:00Z' })).toBe('2027-01-08');
    const early = { date: '2027-01-05', time: '08:00', done: '2027-01-08T10:00Z' };
    expect(dateOf({}, early)).toBe('2027-01-09');
  });

  it('does not repeat a date when a task is done early', () => {
    expect(dateOf({ unit: 'week' }, { date: '2027-01-08', done: '2027-01-05T10:00Z' })).toBe(
      '2027-01-15',
    );
  });

  it('counts from the day of completion if wanted', () => {
    const late = { date: '2027-01-05', done: '2027-01-21T10:00Z' };
    expect(dateOf({ from: 'completion', every: 3 }, late)).toBe('2027-01-24');
    expect(dateOf({ from: 'completion', unit: 'month' }, late)).toBe('2027-02-21');
    // In Berlin it is already the next day.
    const night = { date: '2027-01-05', done: '2027-01-21T23:30Z' };
    expect(dateOf({ from: 'completion' }, night)).toBe('2027-01-23');
  });

  it('ends after a date or a number of times', () => {
    expect(series({ until: '2027-01-02' }, '2027-01-01', 3)).toEqual([
      '2027-01-01',
      '2027-01-02',
      'end',
    ]);
    const first = next({ times: 2 }, { date: '2027-01-01', done: '2027-01-01T10:00Z' });
    expect(first?.repeat.times).toBe(1);
    expect(next({ times: 1 }, { date: '2027-01-02', done: '2027-01-02T10:00Z' })).toBeUndefined();
    // Later years have more digits than a date in the app can have.
    expect(dateOf({ unit: 'year' }, { date: '9998-12-31', done: '2027-01-01T10:00Z' })).toBe(
      undefined,
    );
  });
});

describe('repeatSchema', () => {
  it.each([
    { every: 0 },
    { every: 1.5 },
    { unit: 'week', weekdays: [8] },
    { unit: 'day', weekdays: [1] },
    { until: '2027-01-01', times: 3 },
  ])('rejects %j', (change) => {
    expect(repeatSchema.safeParse({ ...base, ...change }).success).toBe(false);
  });
});
