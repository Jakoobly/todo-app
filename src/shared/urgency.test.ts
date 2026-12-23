import { describe, expect, it } from 'vitest';
import { urgencyOf } from './urgency.ts';

const timeZone = 'Europe/Berlin';
const task = (date: string, time: string | null, dueAt: string, overdueAt = dueAt) => ({
  status: 'open' as const,
  due: { date, time, timeZone, end: null },
  dueAt,
  overdueAt,
});
const at = (instant: string) => new Date(instant);

describe('urgencyOf', () => {
  // Both use the same instants that the server calculates for Berlin.
  const wholeDay = task('2027-01-15', null, '2027-01-15T23:00:00.000Z');
  const timed = task('2027-01-15', '18:00', '2027-01-15T17:00:00.000Z');

  it('turns red without a time only on the following day', () => {
    expect(urgencyOf(wholeDay, at('2027-01-15T22:59:59.999Z'))).toBe('soon');
    expect(urgencyOf(wholeDay, at('2027-01-15T23:00:00.000Z'))).toBe('overdue');
  });

  it('turns red with a time at that minute', () => {
    expect(urgencyOf(timed, at('2027-01-15T16:59:59.999Z'))).toBe('soon');
    expect(urgencyOf(timed, at('2027-01-15T17:00:00.000Z'))).toBe('overdue');
  });

  it('turns yellow 24 hours ahead', () => {
    expect(urgencyOf(timed, at('2027-01-14T16:59:59.999Z'))).toBeUndefined();
    expect(urgencyOf(timed, at('2027-01-14T17:00:00.000Z'))).toBe('soon');
  });

  it('stays yellow during a period', () => {
    const period = task(
      '2027-01-15',
      '18:00',
      '2027-01-15T17:00:00.000Z',
      '2027-01-15T19:00:00.000Z',
    );
    expect(urgencyOf(period, at('2027-01-15T18:59:00.000Z'))).toBe('soon');
    expect(urgencyOf(period, at('2027-01-15T19:00:00.000Z'))).toBe('overdue');
  });

  it('is green when done and has no color without a date', () => {
    expect(urgencyOf({ ...timed, status: 'done' }, at('2030-01-01T00:00:00Z'))).toBe('done');
    const undated = { status: 'open' as const, due: null, dueAt: null, overdueAt: null };
    expect(urgencyOf(undated)).toBeUndefined();
  });
});
