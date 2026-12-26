import { describe, expect, it } from 'vitest';
import { dueSchema } from '../shared/due.ts';
import { dueInstant, isValidPeriod } from './due.ts';

const timeZone = 'Europe/Berlin';
const instant = (date: string, time: string | null) =>
  dueInstant({ date, time, timeZone }).toISOString();

describe('dueInstant', () => {
  it('keeps 18:00 on the wall clock across both clock changes', () => {
    expect(instant('2027-03-27', '18:00')).toBe('2027-03-27T17:00:00.000Z');
    expect(instant('2027-03-28', '18:00')).toBe('2027-03-28T16:00:00.000Z');
    expect(instant('2027-10-30', '18:00')).toBe('2027-10-30T16:00:00.000Z');
    expect(instant('2027-10-31', '18:00')).toBe('2027-10-31T17:00:00.000Z');
  });

  it('handles a skipped and a repeated hour', () => {
    expect(instant('2027-03-28', '02:30')).toBe('2027-03-28T01:30:00.000Z');
    expect(instant('2027-10-31', '02:30')).toBe('2027-10-31T00:30:00.000Z');
  });

  it('ends a date without a time at the start of the next local day', () => {
    expect(instant('2026-12-23', null)).toBe('2026-12-23T23:00:00.000Z');
    expect(instant('2027-03-28', null)).toBe('2027-03-28T22:00:00.000Z');
  });
});

const period = (from: string, to: string) => {
  const [date = '', time = ''] = from.split(' ');
  const [endDate = '', endTime = ''] = to.split(' ');
  return isValidPeriod({ date, time, timeZone, end: { date: endDate, time: endTime } });
};

describe('isValidPeriod', () => {
  it('accepts a period over midnight and rejects an end before or at the beginning', () => {
    expect(period('2027-01-01 22:00', '2027-01-02 01:00')).toBe(true);
    expect(period('2027-01-01 22:00', '2027-01-01 21:59')).toBe(false);
    expect(period('2027-01-01 22:00', '2027-01-01 22:00')).toBe(false);
  });

  it('notices that a skipped hour turns a later clock time into an earlier moment', () => {
    // 02:30 does not exist on this day and means 03:30.
    expect(period('2027-03-28 02:30', '2027-03-28 03:15')).toBe(false);
    expect(period('2027-03-28 01:30', '2027-03-28 03:15')).toBe(true);
  });

  it('needs a time at the beginning', () => {
    const end = { date: '2027-01-02', time: '10:00' };
    expect(isValidPeriod({ date: '2027-01-01', time: null, timeZone, end })).toBe(false);
  });
});

describe('dueSchema', () => {
  it.each([
    { date: '2027-02-29', time: null, timeZone },
    { date: '2027-01-01', time: '25:00', timeZone },
    { date: '2027-01-01', time: '18:00', timeZone: 'Mars/Olympus' },
    { date: '2027-01-01', time: '18:00', timeZone: '+01:00' },
    // In UTC, this instant would already be in the year 10000.
    { date: '9999-12-31', time: '23:59', timeZone: 'Etc/GMT+12' },
  ])('rejects $date $time $timeZone', (value) => {
    expect(dueSchema.safeParse(value).success).toBe(false);
  });

  it('accepts a date with and without a time', () => {
    expect(dueSchema.safeParse({ date: '2028-02-29', time: '18:00', timeZone }).success).toBe(true);
    expect(dueSchema.safeParse({ date: '2028-02-29', time: null, timeZone }).success).toBe(true);
  });
});
