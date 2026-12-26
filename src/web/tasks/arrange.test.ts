import { expect, it } from 'vitest';
import type { Task } from '../../shared/tasks.ts';
import { applyOrder, arrange, taskLines } from './arrange.ts';

type Sketch = { after?: string[]; done?: boolean; sectionId?: string };

/** Tasks named by their ids, in the order in which they are written down. */
function sketch(tasks: Record<string, Sketch>): Task[] {
  return Object.entries(tasks).map(
    ([id, { after = [], done = false, sectionId = null }]) =>
      ({
        id,
        title: id,
        status: done ? 'done' : 'open',
        sectionId,
        after: after.map((other) => ({
          id: other,
          title: other,
          done: tasks[other]?.done ?? false,
        })),
      }) as unknown as Task,
  );
}

/** Each ">" is one step inwards. "!" marks a task that only waits for the row right above. */
const text = (tasks: Record<string, Sketch>) =>
  arrange(sketch(tasks))
    .map(
      ({ task, depth, followsDirectly }) =>
        '>'.repeat(depth) + task.id + (followsDirectly ? '!' : ''),
    )
    .join(' ');

it('keeps the chosen order when nothing waits', () => {
  expect(text({ b: {}, a: {}, c: {} })).toBe('b a c');
  expect(text({})).toBe('');
});

it('puts a waiting task below the one it waits for, wherever it was before', () => {
  expect(text({ a: {}, x: {}, b: { after: ['a'] } })).toBe('a >b! x');
  expect(text({ b: { after: ['a'] }, x: {}, a: {} })).toBe('x a >b!');
});

it('shows chains step by step', () => {
  expect(text({ c: { after: ['b'] }, b: { after: ['a'] }, a: {}, x: {} })).toBe('a >b! >>c! x');
});

it('keeps the order among tasks that wait for the same one', () => {
  expect(text({ c: { after: ['a'] }, a: {}, b: { after: ['a'] } })).toBe('a >c! >b');
});

it('puts a task that waits for several below the last of them', () => {
  expect(text({ c: { after: ['a', 'b'] }, a: {}, b: {}, x: {} })).toBe('a b >c x');
  // "b" hangs below "a", so "x" is the last one although "b" was written down later.
  expect(text({ a: {}, x: {}, b: { after: ['a'] }, c: { after: ['x', 'b'] } })).toBe('a >b! x >c');
});

it('lets go once the other task is done, and never moves done tasks', () => {
  expect(text({ a: { done: true }, x: {}, b: { after: ['a'] } })).toBe('a x b');
  expect(text({ a: {}, x: {}, b: { after: ['a'], done: true } })).toBe('a x b');
  // One is done already, so only the row above is left.
  expect(text({ a: { done: true }, b: {}, x: {}, c: { after: ['a', 'b'] } })).toBe('a b >c! x');
});

it('leaves tasks in their section and ignores what is not in view', () => {
  expect(text({ a: {}, x: { sectionId: 'S' }, b: { after: ['a'], sectionId: 'S' } })).toBe('a x b');
  expect(text({ x: {}, b: { after: ['elsewhere'] } })).toBe('x b');
});

it('applies an order before the server has answered', () => {
  const tasks = sketch({ a: {}, b: { sectionId: 'S' }, c: {}, fresh: {} });
  const next = applyOrder(tasks, { ids: ['c', 'b', 'a'], under: { a: 'S', b: null } });
  expect(next.map(({ id, sectionId }) => [id, sectionId])).toEqual([
    ['c', null],
    ['b', null],
    ['a', 'S'],
    ['fresh', null],
  ]);
});

it('lists what can be moved as it is shown', () => {
  const tasks = sketch({ b: { after: ['a'] }, a: {}, c: { sectionId: 'S' } });
  expect(taskLines(tasks, [{ id: 'S', name: 'Teil' }])).toEqual([
    { id: 'a', title: 'a', isHeading: false, depth: 0 },
    { id: 'b', title: 'b', isHeading: false, depth: 1 },
    { id: 'S', title: 'Teil', isHeading: true, depth: 0 },
    { id: 'c', title: 'c', isHeading: false, depth: 0 },
  ]);
});
