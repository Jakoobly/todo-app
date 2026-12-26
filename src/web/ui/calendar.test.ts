import { describe, expect, it } from 'vitest';
import { daysOf, monthText, shiftDate, shiftMonth } from './calendar.ts';

describe('the calendar', () => {
  it('starts weeks on Monday', () => {
    expect(daysOf('2027-02')).toMatchObject({ lead: 0 }); // 1 February 2027 is a Monday.
    expect(daysOf('2026-02')).toMatchObject({ lead: 6 }); // 1 February 2026 is a Sunday.
  });

  it('knows how long a month is', () => {
    expect(daysOf('2028-02').days).toHaveLength(29);
    expect(daysOf('2027-02').days).toHaveLength(28);
    expect(daysOf('2026-12').days.at(-1)).toBe('2026-12-31');
  });

  it('moves across months, years and the change of clocks', () => {
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDate('2027-03-28', 1)).toBe('2027-03-29');
    expect(shiftDate('2027-10-31', -7)).toBe('2027-10-24');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
    expect(monthText('2027-03')).toBe('März 2027');
  });
});
