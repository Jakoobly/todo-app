import { describe, expect, it } from 'vitest';
import { historyPageSchema } from '../../shared/history.ts';
import {
  candidatesSchema,
  type Task,
  type TaskChange,
  taskWithSubtasksSchema,
} from '../../shared/tasks.ts';
import { setupPeople, type TestPerson } from '../testing/people.ts';

const read = async (person: TestPerson, { id }: { id: string }) =>
  taskWithSubtasksSchema.parse(await (await person.send('GET', `/tasks/${id}`)).json());
const candidates = async (person: TestPerson, { id }: { id: string }) =>
  candidatesSchema
    .parse(await (await person.send('GET', `/tasks/${id}/candidates`)).json())
    .map(({ title }) => title);

async function setup() {
  const app = await setupPeople();
  const { alex } = app;
  const change = async (task: Task, values: TaskChange, person = alex) => {
    const response = await person.change(task.id, values);
    return response.status;
  };
  return {
    ...app,
    a: await alex.add({ title: 'A' }),
    b: await alex.add({ title: 'B' }),
    c: await alex.add({ title: 'C' }),
    change,
    after: (task: Task, ...others: Task[]) => change(task, { after: others.map(({ id }) => id) }),
    done: (task: Task) => change(task, { status: 'done' }),
  };
}

describe('"Erst nach"', () => {
  it('keeps a task from being completed until the other one is done', async () => {
    const { alex, a, b, after, done } = await setup();
    expect(await after(b, a)).toBe(200);
    expect((await read(alex, b)).task.after).toEqual([{ id: a.id, title: 'A', done: false }]);
    const refused = await alex.change(b.id, { status: 'done' });
    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({ error: '„B“ geht erst nach „A“' });
    expect((await read(alex, b)).task.status).toBe('open');

    expect(await done(a)).toBe(200);
    expect(await done(b)).toBe(200);
  });

  it('frees the task when the other one is deleted, and holds it again once restored', async () => {
    const { alex, a, b, after, done, change } = await setup();
    await after(b, a);
    await alex.send('DELETE', `/tasks/${a.id}`);
    expect((await read(alex, b)).task.after).toEqual([]);
    expect(await done(b)).toBe(200);
    await change(b, { status: 'open' });
    await alex.send('POST', `/trash/tasks/${a.id}/restore`);
    expect(await done(b)).toBe(409);
  });

  it('refuses short and long circles', async () => {
    const { alex, a, b, c, after } = await setup();
    expect(await after(a, a)).toBe(400);
    expect(await after(b, a)).toBe(200);
    expect(await after(a, b)).toBe(400);
    expect(await after(c, b)).toBe(200);
    expect(await after(a, c)).toBe(400);
    expect((await read(alex, a)).task.after).toEqual([]);
    expect(await candidates(alex, a)).toEqual([]);
    expect(await candidates(alex, c)).toEqual(['A', 'B']);

    // Also through a task that lies in the trash, because it can come back.
    await alex.send('DELETE', `/tasks/${b.id}`);
    expect(await after(a, c)).toBe(400);
  });

  it('refuses circles through a goal, which needs its subtasks', async () => {
    const { alex, a, b, after } = await setup();
    const sub = await alex.add({ title: 'Unter A', parentId: a.id });
    expect(await after(sub, a)).toBe(400);
    expect(await after(b, a)).toBe(200);
    expect(await after(sub, b)).toBe(400);
  });

  it('counts when a goal is completed with everything below', async () => {
    const { alex, a, c, after, change, done } = await setup();
    const first = await alex.add({ title: 'Erst', parentId: a.id });
    const second = await alex.add({ title: 'Dann', parentId: a.id });
    const all = { status: 'done', completeSubtasks: true } as const;
    await after(second, first, c);
    expect(await change(a, all)).toBe(409);
    expect((await read(alex, a)).task.subtasks.done).toBe(0);
    await done(c);
    expect(await change(a, all)).toBe(200);
  });

  it('does not ask about a goal that has to wait itself', async () => {
    const { alex, a, b, after, done } = await setup();
    const sub = await alex.add({ title: 'Unter A', parentId: a.id });
    await after(a, b);
    await done(sub);
    expect((await read(alex, sub)).task.parent?.ready).toBe(false);
    await done(b);
    expect((await read(alex, sub)).task.parent?.ready).toBe(true);
  });

  it('only works within one list and ends when a task moves', async () => {
    const { alex, bea, a, b, c, after, change } = await setup();
    const foreign = await bea.add({ title: 'Fremd' });
    expect(await after(a, foreign)).toBe(400);
    expect(await change(a, { after: ['gibt-es-nicht'] })).toBe(400);

    await after(b, a);
    await after(c, b);
    const { id } = (await (await alex.send('POST', '/lists', { name: 'Feste' })).json()) as Task;
    await change(b, { listId: id });
    expect((await read(alex, b)).task.after).toEqual([]);
    expect((await read(alex, c)).task.after).toEqual([]);
  });

  it('needs the right to edit and appears in the history', async () => {
    const { alex, bea, cleo, a, b, after, change } = await setup();
    await alex.share(bea, 'view');
    expect(await change(b, { after: [a.id] }, bea)).toBe(403);
    expect(await change(b, { after: [a.id] }, cleo)).toBe(404);
    expect((await bea.send('GET', `/tasks/${b.id}/candidates`)).status).toBe(403);
    expect((await cleo.send('GET', `/tasks/${b.id}/candidates`)).status).toBe(404);
    await after(b, a);
    const history = await (await bea.send('GET', `/tasks/${b.id}/history`)).json();
    expect(historyPageSchema.parse(history).entries[0]?.changes).toEqual([
      { field: 'after', from: '', to: '„A“' },
    ]);
  });
});

describe('levels', () => {
  it('go up to three below the goal, and each counts only what is directly below', async () => {
    const { alex, a, change, done } = await setup();
    const one = await alex.add({ title: '1', parentId: a.id });
    const two = await alex.add({ title: '2', parentId: one.id });
    const three = await alex.add({ title: '3', parentId: two.id });
    const four = { listId: alex.listId, title: '4', parentId: three.id };
    expect((await alex.send('POST', '/tasks', four)).status).toBe(400);
    expect((await read(alex, a)).task.subtasks).toEqual({ done: 0, total: 1 });

    // The question moves up one level at a time.
    const levels: [Task, Task][] = [
      [three, two],
      [two, one],
      [one, a],
    ];
    for (const [task, goal] of levels) {
      expect(await done(task)).toBe(200);
      expect((await read(alex, task)).task.parent).toMatchObject({ id: goal.id, ready: true });
      expect((await read(alex, goal)).task.subtasks).toEqual({ done: 1, total: 1 });
    }
    expect(await done(a)).toBe(200);

    // Opening the lowest one opens everything above, but nothing beside.
    await change(three, { status: 'open' });
    for (const task of [a, one, two]) expect((await read(alex, task)).task.status).toBe('open');
  });

  it('go into the trash, back and into another list together', async () => {
    const { alex, a, change } = await setup();
    const one = await alex.add({ title: '1', parentId: a.id });
    const two = await alex.add({ title: '2', parentId: one.id });
    await alex.send('DELETE', `/tasks/${a.id}`);
    expect((await alex.send('GET', `/tasks/${two.id}`)).status).toBe(404);
    await alex.send('POST', `/trash/tasks/${a.id}/restore`);
    const { id } = (await (await alex.send('POST', '/lists', { name: 'Feste' })).json()) as Task;
    await change(a, { listId: id });
    expect((await read(alex, two)).task.listId).toBe(id);
  });
});
