import { describe, expect, it } from 'vitest';
import { follow, resized, type Retreat } from './retreat.ts';

const after = (...positions: number[]) =>
  positions.reduce<Retreat>(follow, { turn: 0, away: false }).away;

describe('the bar', () => {
  it('leaves on the way down and returns on the way up', () => {
    expect(after(20, 60, 200)).toBe(true);
    expect(after(20, 60, 200, 180)).toBe(false);
    expect(after(20, 60, 200, 180, 300)).toBe(true);
  });

  it('also follows a slow finger', () => {
    const down = Array.from({ length: 60 }, (_, step) => step);
    expect(after(...down)).toBe(true);
    expect(after(...down, 57, 55, 53, 51)).toBe(false);
  });

  it('does not flicker when the finger trembles', () => {
    expect(after(200, 196, 201, 195, 199)).toBe(true);
    expect(after(200, 180, 190, 182, 195)).toBe(false);
  });

  it('stays as it is when the page changes its length', () => {
    expect(resized({ turn: 300, away: true }, 240)).toEqual({ turn: 240, away: true });
    expect(resized({ turn: 300, away: false }, 360)).toEqual({ turn: 360, away: false });
    expect(resized({ turn: 300, away: true }, 0).away).toBe(false);
  });

  it('is always there at the top', () => {
    expect(after(200, 10)).toBe(false);
    expect(after(5, 16)).toBe(false);
  });
});
