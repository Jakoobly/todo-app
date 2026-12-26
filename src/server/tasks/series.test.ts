import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Repeat } from '../../shared/repeat.ts';
import { taskPageSchema, trashSchema } from '../../shared/tasks.ts';
import { setupPeople } from '../testing/people.ts';
import { emptyOldTrash } from './archive.ts';

const due = { date: '2027-01-05', time: null, timeZone: 'Europe/Berlin', end: null };
const repeat: Repeat = {
  unit: 'week',
  every: 2,
  weekdays: [2],
  from: 'due',
  until: null,
  times: null,
};

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-01-05T10:00Z'), toFake: ['Date'] });
});
afterEach(() => vi.useRealTimers());

async function setup() {
  const { alex, db } = await setupPeople();
  const task = await alex.add({
    title: 'Müll',
    notes: 'Gelbe Tonne',
    priority: 'low',
    due,
    repeat,
  });
  const archive = async () =>
    taskPageSchema.parse(await (await alex.send('GET', '/archive')).json()).tasks;
  const trash = async () =>
    trashSchema.parse(await (await alex.send('GET', '/trash')).json()).tasks;
  return { alex, db, task, archive, trash };
}

it('creates the next task when one is checked off, and only once', async () => {
  const { alex, task, archive } = await setup();
  await Promise.all([
    alex.change(task.id, { status: 'done' }),
    alex.change(task.id, { status: 'done' }),
  ]);
  await alex.change(task.id, { status: 'done' });

  const open = await alex.tasks();
  expect(open).toMatchObject([
    { title: 'Müll', notes: 'Gelbe Tonne', priority: 'low', due: { date: '2027-01-19' }, repeat },
  ]);
  await alex.change(open[0]?.id ?? '', { status: 'done' });
  expect(await alex.tasks()).toMatchObject([{ due: { date: '2027-02-02' } }]);
  expect(await archive()).toHaveLength(2);
});

it('removes the new task when checking off is undone', async () => {
  const { alex, task, trash } = await setup();
  await alex.change(task.id, { status: 'done' });
  await alex.change(task.id, { status: 'open' });
  expect(await alex.tasks()).toEqual([task]);
  expect(await trash()).toEqual([]);
  await alex.change(task.id, { status: 'done' });
  expect(await alex.tasks()).toHaveLength(1);
});

it('saves a new task that was already edited in the trash', async () => {
  const { alex, task, trash } = await setup();
  await alex.change(task.id, { status: 'done' });
  const [next] = await alex.tasks();
  vi.setSystemTime(new Date('2027-01-06T10:00Z'));
  await alex.change(next?.id ?? '', { notes: 'Diesmal Papier' });
  await alex.change(task.id, { status: 'open' });
  expect(await alex.tasks()).toEqual([task]);
  expect(await trash()).toMatchObject([{ notes: 'Diesmal Papier', repeat: null }]);
});

it('does not mistake sorting the list for an edit of the new task', async () => {
  const { alex, task, trash } = await setup();
  const other = await alex.add({ title: 'Papier' });
  await alex.change(task.id, { status: 'done' });
  const [next] = await alex.tasks();
  vi.setSystemTime(new Date('2027-01-06T10:00Z'));
  await alex.send('POST', `/lists/${alex.listId}/tasks/order`, { ids: [other.id, next?.id] });
  await alex.change(task.id, { status: 'open' });
  expect(await alex.tasks()).toHaveLength(2);
  expect(await trash()).toEqual([]);
});

it('brings an edited new task back from the trash with its subtasks', async () => {
  const { alex, task, trash } = await setup();
  await alex.change(task.id, { status: 'done' });
  const [next] = await alex.tasks();
  vi.setSystemTime(new Date('2027-01-05T11:00Z'));
  await alex.change(next?.id ?? '', { repeat: null });
  await alex.add({ title: 'Tonne waschen', parentId: next?.id ?? '' });

  // A slow device, on which every look at the clock shows a later time.
  let now = Date.parse('2027-01-06T10:00Z');
  const RealDate = Date;
  vi.stubGlobal(
    'Date',
    class extends RealDate {
      constructor(...args: [] | [string | number | Date]) {
        super(args[0] ?? (now += 1));
      }
    },
  );
  await alex.change(task.id, { status: 'open' });
  vi.unstubAllGlobals();

  const [deleted] = await trash();
  expect((await alex.send('POST', `/trash/tasks/${deleted?.id}/restore`)).status).toBe(200);
  expect((await alex.tasks()).find(({ id }) => id === deleted?.id)?.subtasks.total).toBe(1);
});

it('never has two open tasks, even if an old one is opened again', async () => {
  const { alex, task } = await setup();
  await alex.change(task.id, { status: 'done' });
  const [second] = await alex.tasks();
  await alex.change(second?.id ?? '', { status: 'done' });

  await alex.change(task.id, { status: 'open' });
  const open = await alex.tasks();
  expect(open.filter((entry) => entry.repeat)).toHaveLength(1);
  expect(open.find(({ id }) => id === task.id)?.repeat).toBeNull();
});

it('remembers the 31st across a short month, until the date is changed', async () => {
  const { alex } = await setupPeople();
  const monthly = { ...repeat, unit: 'month' as const, every: 1, weekdays: [] };
  const task = await alex.add({
    title: 'Miete',
    due: { ...due, date: '2027-01-31' },
    repeat: monthly,
  });
  await alex.change(task.id, { status: 'done' });
  const [february] = await alex.tasks();
  expect(february?.due?.date).toBe('2027-02-28');
  // An unrelated change must not turn the 28th into the new rhythm.
  await alex.change(february?.id ?? '', {
    title: 'Miete zahlen',
    repeat: { ...monthly, times: 5 },
  });
  await alex.change(february?.id ?? '', { status: 'done' });
  const [march] = await alex.tasks();
  expect(march?.due?.date).toBe('2027-03-31');

  await alex.change(march?.id ?? '', { due: { ...due, date: '2027-03-15' } });
  await alex.change(march?.id ?? '', { status: 'done' });
  expect(await alex.tasks()).toMatchObject([{ due: { date: '2027-04-15' } }]);
});

it('goes on when the finished task is deleted for good', async () => {
  const { alex, task, db } = await setup();
  await alex.change(task.id, { status: 'done' });
  await alex.send('DELETE', `/tasks/${task.id}`);
  emptyOldTrash(db, new Date('2027-03-01T00:00Z'));
  expect(await alex.tasks()).toMatchObject([{ due: { date: '2027-01-19' } }]);
});

it('needs a date', async () => {
  const { alex, task } = await setup();
  const body = { listId: alex.listId, title: 'Ohne Datum', repeat };
  expect((await alex.send('POST', '/tasks', body)).status).toBe(400);
  const response = await alex.change(task.id, { due: null });
  expect(await response.json()).toEqual({ error: 'Eine Wiederholung braucht ein Datum' });
  expect((await alex.change(task.id, { due: null, repeat: null })).status).toBe(200);
});

it('leaves the next task alone when the finished one has moved to another list', async () => {
  const { alex, bea } = await setupPeople();
  await alex.share(bea, 'edit');
  const task = await alex.add({ title: 'Müll', due, repeat });
  await alex.change(task.id, { status: 'done' });
  expect((await bea.change(task.id, { listId: bea.listId })).status).toBe(200);
  await alex.send('DELETE', `/lists/${alex.listId}/members/${bea.id}`);

  expect((await bea.change(task.id, { status: 'open' })).status).toBe(200);
  expect(await alex.tasks()).toMatchObject([{ title: 'Müll', due: { date: '2027-01-19' } }]);
  expect(await bea.tasks()).toMatchObject([{ id: task.id, repeat: null }]);
});
