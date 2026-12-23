import { afterEach, describe, expect, it, vi } from 'vitest';
import { taskPageSchema, taskSchema, trashSchema } from '../../shared/tasks.ts';
import { lists, tasks } from '../db/schema.ts';
import { setupPeople } from '../testing/people.ts';
import { emptyOldTrash } from './archive.ts';

const day = 24 * 60 * 60_000;
type Person = Awaited<ReturnType<typeof setupPeople>>['alex'];

const archive = async (person: Person, offset = 0) =>
  taskPageSchema.parse(await (await person.send('GET', `/archive?offset=${offset}`)).json());
const trash = async (person: Person) =>
  trashSchema.parse(await (await person.send('GET', '/trash')).json());

const fullTask = {
  title: 'Steuer',
  notes: 'Belege\nim Ordner',
  priority: 'high' as const,
  place: 'Büro',
  due: {
    date: '2027-05-31',
    time: '10:00',
    timeZone: 'Europe/Berlin',
    end: { date: '2027-05-31', time: '12:00' },
  },
};

afterEach(() => vi.useRealTimers());

describe('archive', () => {
  it('takes done tasks at once and gives them back unchanged', async () => {
    const { alex } = await setupPeople();
    const task = await alex.add(fullTask);
    await alex.change(task.id, { status: 'waiting' });
    await alex.change(task.id, { status: 'done' });
    expect(await alex.tasks()).toEqual([]);
    expect((await archive(alex)).tasks).toMatchObject([{ ...fullTask, status: 'done' }]);

    const undone = await alex.change(task.id, { status: 'waiting' });
    expect(await undone.json()).toEqual({ ...task, status: 'waiting' });
    expect((await archive(alex)).tasks).toEqual([]);
  });

  it('is not disturbed by completing twice', async () => {
    const { alex } = await setupPeople();
    const { id } = await alex.add({ title: 'Einmal' });
    vi.useFakeTimers({ now: Date.now(), toFake: ['Date'] });
    const first = taskSchema.parse(await (await alex.change(id, { status: 'done' })).json());
    vi.setSystemTime(Date.now() + 5000);
    const second = taskSchema.parse(await (await alex.change(id, { status: 'done' })).json());
    expect(second).toEqual(first);
    expect((await archive(alex)).tasks).toHaveLength(1);
  });

  it('comes in pages, newest first', async () => {
    const { alex, db } = await setupPeople();
    db.insert(tasks)
      .values(
        Array.from({ length: 101 }, (_, index) => ({
          listId: alex.listId,
          title: String(index),
          status: 'done' as const,
          completedAt: new Date(index * 1000),
        })),
      )
      .run();
    const first = await archive(alex);
    expect(first.tasks).toHaveLength(100);
    expect(first.tasks[0]?.title).toBe('100');
    expect(first.hasMore).toBe(true);
    expect(await archive(alex, 100)).toMatchObject({ tasks: [{ title: '0' }], hasMore: false });
  });
});

describe('trash', () => {
  it('restores a task with everything it had', async () => {
    const { alex } = await setupPeople();
    const task = await alex.add(fullTask);
    await alex.send('DELETE', `/tasks/${task.id}`);
    expect((await trash(alex)).tasks).toMatchObject([task]);

    const path = `/trash/tasks/${task.id}/restore`;
    expect((await alex.send('POST', path)).status).toBe(200);
    expect((await alex.send('POST', path)).status).toBe(404);
    expect(await alex.tasks()).toEqual([task]);
  });

  it('restores a list with its tasks, but not those deleted before', async () => {
    const { alex } = await setupPeople();
    const kept = await alex.add({ title: 'Bleibt' });
    const deleted = await alex.add({ title: 'Schon vorher weg' });
    await alex.send('DELETE', `/tasks/${deleted.id}`);
    await alex.send('DELETE', `/lists/${alex.listId}`);
    expect(await trash(alex)).toMatchObject({ lists: [{ name: 'Aufgaben' }], tasks: [] });

    await alex.send('POST', `/trash/lists/${alex.listId}/restore`);
    expect(await alex.tasks()).toEqual([kept]);
    expect(await trash(alex)).toMatchObject({ lists: [], tasks: [{ title: 'Schon vorher weg' }] });
  });

  it('is emptied after exactly 30 days', async () => {
    const { alex, db } = await setupPeople();
    const now = new Date('2027-01-01T12:00:00Z');
    const task = await alex.add({ title: 'Alt' });
    await alex.add({ title: 'Bleibt' });
    db.insert(lists)
      .values({
        ownerId: db.select().from(lists).all()[0]?.ownerId ?? '',
        name: 'Alte Liste',
        deletedAt: now,
      })
      .run();
    vi.useFakeTimers({ now, toFake: ['Date'] });
    await alex.send('DELETE', `/tasks/${task.id}`);

    emptyOldTrash(db, new Date(now.getTime() + 30 * day - 1));
    expect(await trash(alex)).toMatchObject({ lists: [{}], tasks: [{}] });
    emptyOldTrash(db, new Date(now.getTime() + 30 * day));
    expect(await trash(alex)).toEqual({ lists: [], tasks: [] });
    expect(await alex.tasks()).toMatchObject([{ title: 'Bleibt' }]);
  });
});

it('hides archive and trash from everyone else', async () => {
  const { alex, bea } = await setupPeople();
  const done = await alex.add({ title: 'Erledigt' });
  await alex.change(done.id, { status: 'done' });
  const task = await alex.add({ title: 'Gelöscht' });
  await alex.send('DELETE', `/tasks/${task.id}`);

  expect((await archive(bea)).tasks).toEqual([]);
  expect(await trash(bea)).toEqual({ lists: [], tasks: [] });
  expect((await bea.change(done.id, { status: 'open' })).status).toBe(404);
  expect((await bea.send('POST', `/trash/tasks/${task.id}/restore`)).status).toBe(404);
  await alex.send('DELETE', `/lists/${alex.listId}`);
  expect((await bea.send('POST', `/trash/lists/${alex.listId}/restore`)).status).toBe(404);
});
