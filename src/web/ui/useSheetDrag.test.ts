import { expect, it } from 'vitest';
import { closesSheet } from './useSheetDrag.ts';

it('closes a sheet that is pulled far or flicked, and keeps it otherwise', () => {
  expect(closesSheet(200, 2000, 600)).toBe(true);
  expect(closesSheet(60, 80, 600)).toBe(true);
  expect(closesSheet(60, 600, 600)).toBe(false);
  expect(closesSheet(20, 10, 600)).toBe(false);
});
