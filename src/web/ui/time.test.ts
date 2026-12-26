import { describe, expect, it } from 'vitest';
import { timeAt, wheelPosition } from './time.ts';

const now = new Date('2027-01-05T10:20:00');

describe('the time wheel', () => {
  it('suggests the next full hour, but never the next day', () => {
    expect(wheelPosition('', now)).toEqual({ hour: 11, minute: 0 });
    expect(wheelPosition('', new Date('2027-01-05T23:20:00'))).toEqual({ hour: 23, minute: 0 });
  });

  it('points at the nearest step without leaving the hour', () => {
    expect(wheelPosition('09:07', now)).toEqual({ hour: 9, minute: 1 });
    expect(wheelPosition('09:58', now)).toEqual({ hour: 9, minute: 11 });
  });

  it('writes times with two digits', () => {
    expect(timeAt(7, 1)).toBe('07:05');
    expect(timeAt(0, 0)).toBe('00:00');
    expect(timeAt(23, 11)).toBe('23:55');
  });
});
