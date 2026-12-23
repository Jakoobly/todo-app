import { describe, expect, it } from 'vitest';
import { dueSchema } from '../shared/due.ts';
import { dueInstant } from './due.ts';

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

describe('dueSchema', () => {
  it.each([
    { date: '2027-02-29', time: null, timeZone },
    { date: '2027-01-01', time: '25:00', timeZone },
    { date: '2027-01-01', time: '18:00', timeZone: 'Mars/Olympus' },
    { date: '2027-01-01', time: '18:00', timeZone: '+01:00' },
  ])('rejects $date $time $timeZone', (value) => {
    expect(dueSchema.safeParse(value).success).toBe(false);
  });

  it('accepts a date with and without a time', () => {
    expect(dueSchema.safeParse({ date: '2028-02-29', time: '18:00', timeZone }).success).toBe(true);
    expect(dueSchema.safeParse({ date: '2028-02-29', time: null, timeZone }).success).toBe(true);
  });
});
