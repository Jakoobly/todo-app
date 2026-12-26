import { expect, it } from 'vitest';
import { linesOf, move, orderOf } from './moves.ts';

const headings = [
  { id: 'H1', name: 'Eins' },
  { id: 'H2', name: 'Zwei' },
];
const lines = linesOf(
  [
    { id: 'b', title: 'B', headingId: 'H1' },
    { id: 'a', title: 'A', headingId: null },
    { id: 'c', title: 'C', headingId: 'H1' },
  ],
  headings,
);
const text = (all: { id: string }[]) => all.map(({ id }) => id).join(' ');

it('shows what has no heading first, and empty headings too', () => {
  expect(text(lines)).toBe('a H1 b c H2');
  expect(orderOf(lines)).toEqual({
    ids: ['a', 'b', 'c'],
    headings: ['H1', 'H2'],
    under: { a: null, b: 'H1', c: 'H1' },
  });
});

it('moves an item across headings', () => {
  const down = move(lines, 'a', 1);
  expect(text(down)).toBe('H1 a b c H2');
  expect(orderOf(down).under['a']).toBe('H1');
  expect(text(move(lines, 'c', 1))).toBe('a H1 b H2 c');
  expect(text(move(lines, 'b', -1))).toBe('a b H1 c H2');
});

it('moves a heading with everything below it', () => {
  expect(text(move(lines, 'H1', 1))).toBe('a H2 H1 b c');
  expect(text(move(lines, 'H2', -1))).toBe('a H2 H1 b c');
});

it('stops at both ends', () => {
  expect(move(lines, 'a', -1)).toBe(lines);
  expect(move(lines, 'H1', -1)).toBe(lines);
  expect(move(lines, 'H2', 1)).toBe(lines);
  const last = move(lines, 'c', 1);
  expect(move(last, 'c', 1)).toBe(last);
});

it('moves an item with everything that hangs on it', () => {
  const linked = linesOf(
    [
      { id: 'a', title: 'A', headingId: null },
      { id: 'b', title: 'B', headingId: null, depth: 1 },
      { id: 'c', title: 'C', headingId: null, depth: 2 },
      { id: 'd', title: 'D', headingId: null, depth: 1 },
      { id: 'e', title: 'E', headingId: null },
    ],
    headings,
  );
  expect(text(linked)).toBe('a b c d e H1 H2');
  expect(text(move(linked, 'a', 1))).toBe('e a b c d H1 H2');
  expect(text(move(linked, 'e', -1))).toBe('e a b c d H1 H2');
  // What hangs on something only changes places with what hangs on the same.
  expect(text(move(linked, 'b', 1))).toBe('a d b c e H1 H2');
  expect(text(move(linked, 'd', -1))).toBe('a d b c e H1 H2');
  expect(move(linked, 'b', -1)).toBe(linked);
  expect(move(linked, 'c', 1)).toBe(linked);
  expect(move(linked, 'd', 1)).toBe(linked);

  const below = move(move(linked, 'a', 1), 'a', 1);
  expect(text(below)).toBe('e H1 a b c d H2');
  expect(orderOf(below).under).toEqual({ e: null, a: 'H1', b: 'H1', c: 'H1', d: 'H1' });
});
