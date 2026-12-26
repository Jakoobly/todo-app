import { describe, expect, it } from 'vitest';
import {
  type Task,
  taskPageSchema,
  tasksSchema,
  taskWithSubtasksSchema,
  trashSchema,
} from '../../shared/tasks.ts';
import type { Repeat } from '../../shared/repeat.ts';
import { setupPeople, type TestPerson } from '../testing/people.ts';
import { emptyOldTrash } from './archive.ts';

const day = 24 * 60 * 60_000;
const due = (date: string) => ({ date, time: null, timeZone: 'Europe/Berlin', end: null });
const daily: Repeat = {
  unit: 'day',
  every: 1,
  weekdays: [],
  from: 'due',
  until: null,
  times: null,
};
const titles = (tasks: Task[]) => tasks.map(({ title }) => title);

const read = async (person: TestPerson, { id }: { id: string }) =>
  taskWithSubtasksSchema.parse(await (await person.send('GET', `/tasks/${id}`)).json());
const archive = async (person: TestPerson) =>
  titles(taskPageSchema.parse(await (await person.send('GET', '/archive')).json()).tasks);
const trash = async (person: TestPerson) =>
  titles(trashSchema.parse(await (await person.send('GET', '/trash')).json()).tasks);

async function setup() {
  const app = await setupPeople();
  const goal = await app.alex.add({ title: 'Sommerfest' });
  const sub = (title: string, more = {}) => app.alex.add({ title, parentId: goal.id, ...more });
  return { ...app, goal, place: await sub('Ort buchen'), drinks: await sub('Getränke'), sub };
}

const complete = async (person: TestPerson, { id }: Task) => {
  const response = await person.change(id, { status: 'done' });
  expect(response.status).toBe(200);
  return (await response.json()) as Task;
};

describe('a goal', () => {
  it('counts its subtasks and is never completed by itself', async () => {
    const { alex, goal, place, drinks } = await setup();
    expect((await read(alex, goal)).task.subtasks).toEqual({ done: 0, total: 2 });

    expect((await complete(alex, place)).parent?.ready).toBe(false);
    expect((await read(alex, goal)).task.subtasks).toEqual({ done: 1, total: 2 });

    // This is the moment to ask.
    expect((await complete(alex, drinks)).parent).toEqual({
      id: goal.id,
      title: 'Sommerfest',
      status: 'open',
      ready: true,
    });
    expect((await read(alex, goal)).task).toMatchObject({
      status: 'open',
      subtasks: { done: 2, total: 2 },
    });

    await alex.change(place.id, { status: 'open' });
    expect((await read(alex, goal)).task.subtasks).toEqual({ done: 1, total: 2 });
  });

  it('keeps done subtasks with it until it is done itself', async () => {
    const { alex, goal, place, drinks } = await setup();
    await complete(alex, place);
    expect(titles((await read(alex, goal)).subtasks)).toEqual(['Ort buchen', 'Getränke']);
    expect(await archive(alex)).toEqual([]);
    expect(titles(await alex.tasks())).toEqual(['Sommerfest']);

    await complete(alex, drinks);
    await complete(alex, goal);
    expect(await archive(alex)).toEqual(['Sommerfest']);
    expect(titles((await read(alex, goal)).subtasks)).toEqual(['Ort buchen', 'Getränke']);
    expect(await alex.tasks()).toEqual([]);
  });

  it('is only completed with open subtasks if the person agrees', async () => {
    const { alex, goal, place, drinks } = await setup();
    await complete(alex, place);
    expect((await alex.change(goal.id, { status: 'done' })).status).toBe(409);
    expect((await read(alex, goal)).task.status).toBe('open');

    const change = { status: 'done', completeSubtasks: true } as const;
    expect((await alex.change(goal.id, change)).status).toBe(200);
    expect((await read(alex, goal)).task.subtasks).toEqual({ done: 2, total: 2 });

    // Going back only opens what was completed together with the goal.
    await alex.change(goal.id, { status: 'open' });
    const { subtasks } = await read(alex, goal);
    expect(subtasks.map(({ id, status }) => [id, status])).toEqual([
      [place.id, 'done'],
      [drinks.id, 'open'],
    ]);
  });

  it('gives its subtasks their earlier status back when it opens again', async () => {
    const { alex, goal, place, drinks, sub } = await setup();
    const music = await sub('Musik');
    await alex.change(place.id, { status: 'waiting' });
    await alex.change(drinks.id, { status: 'in_progress' });
    const statuses = async () => (await read(alex, goal)).subtasks.map(({ status }) => status);

    for (const round of [1, 2]) {
      // oxlint-disable-next-line no-await-in-loop -- the order matters here
      await alex.change(goal.id, { status: 'done', completeSubtasks: true });
      // oxlint-disable-next-line no-await-in-loop
      expect(await statuses(), `round ${round}`).toEqual(['done', 'done', 'done']);
      // oxlint-disable-next-line no-await-in-loop
      await alex.change(goal.id, { status: 'open' });
      // oxlint-disable-next-line no-await-in-loop
      expect(await statuses(), `round ${round}`).toEqual(['waiting', 'in_progress', 'open']);
    }

    // Completed on its own, it has no earlier status to return to.
    await alex.change(place.id, { status: 'open' });
    await complete(alex, place);
    await alex.change(goal.id, { status: 'done', completeSubtasks: true });
    await alex.change(goal.id, { status: 'open' });
    expect(await statuses()).toEqual(['done', 'in_progress', 'open']);
    expect(music.status).toBe('open');
  });

  it('opens again with a new or reopened subtask', async () => {
    const { alex, goal, place, drinks, sub } = await setup();
    await complete(alex, place);
    await complete(alex, drinks);
    await complete(alex, goal);
    const more = await sub('Musik');
    expect((await read(alex, goal)).task).toMatchObject({
      status: 'open',
      completedAt: null,
      subtasks: { done: 2, total: 3 },
    });

    expect((await complete(alex, more)).parent?.ready).toBe(true);
    await complete(alex, goal);
    await alex.change(place.id, { status: 'waiting' });
    expect((await read(alex, goal)).task.status).toBe('open');
    expect(await archive(alex)).toEqual([]);
  });

  it('takes its subtasks into the trash and back', async () => {
    const { alex, goal, place, drinks } = await setup();
    await alex.send('DELETE', `/tasks/${place.id}`);
    expect((await read(alex, goal)).task.subtasks).toEqual({ done: 0, total: 1 });

    await alex.send('DELETE', `/tasks/${goal.id}`);
    expect((await alex.send('GET', `/tasks/${drinks.id}`)).status).toBe(404);
    expect(await trash(alex)).toEqual(['Sommerfest']);
    expect((await alex.send('POST', `/trash/tasks/${drinks.id}/restore`)).status).toBe(404);

    expect((await alex.send('POST', `/trash/tasks/${goal.id}/restore`)).status).toBe(200);
    expect(titles((await read(alex, goal)).subtasks)).toEqual(['Getränke']);
    expect(await trash(alex)).toEqual(['Ort buchen']);
    await alex.send('POST', `/trash/tasks/${place.id}/restore`);
    expect((await read(alex, goal)).task.subtasks.total).toBe(2);
  });

  it('disappears for good together with its subtasks', async () => {
    const { db, alex, goal, drinks } = await setup();
    await alex.send('DELETE', `/tasks/${goal.id}`);
    emptyOldTrash(db, new Date(Date.now() + 31 * day));
    expect((await alex.send('GET', `/tasks/${drinks.id}`)).status).toBe(404);
    expect(await trash(alex)).toEqual([]);
  });

  it('opens again when an open subtask comes back from the trash', async () => {
    const { alex, goal, place, drinks } = await setup();
    await alex.send('DELETE', `/tasks/${drinks.id}`);
    await complete(alex, place);
    await complete(alex, goal);
    await alex.send('POST', `/trash/tasks/${drinks.id}/restore`);
    expect((await read(alex, goal)).task.status).toBe('open');
  });

  it('moves to another list as a whole', async () => {
    const { alex, bea, goal, place } = await setup();
    await alex.share(bea, 'edit');
    await alex.change(place.id, { assigneeId: bea.id });
    const { id } = (await (await alex.send('POST', '/lists', { name: 'Feste' })).json()) as Task;
    expect((await alex.change(place.id, { listId: id })).status).toBe(400);
    expect((await alex.change(goal.id, { listId: id })).status).toBe(200);
    const { subtasks } = await read(alex, goal);
    expect(subtasks.map(({ listId }) => listId)).toEqual([id, id]);
    // Bea cannot see the new list.
    expect(subtasks[0]?.assigneeId).toBe(alex.id);
    expect((await bea.send('GET', `/tasks/${place.id}`)).status).toBe(404);
  });

  it('cannot repeat, but its subtasks can', async () => {
    const { alex, goal, sub } = await setup();
    const repeating = { due: due('2026-07-01'), repeat: daily };
    expect((await alex.change(goal.id, repeating)).status).toBe(400);
    const single = await alex.add({ title: 'Blumen gießen', ...repeating });
    const body = { listId: alex.listId, title: 'Kanne', parentId: single.id };
    expect((await alex.send('POST', '/tasks', body)).status).toBe(400);

    const series = await sub('Wetter prüfen', repeating);
    expect((await complete(alex, series)).parent?.ready).toBe(false);
    expect(
      titles((await read(alex, goal)).subtasks).filter((t) => t === series.title),
    ).toHaveLength(2);
  });

  it('does not take a subtask back once it repeats', async () => {
    const { alex } = await setup();
    const goal = await alex.add({ title: 'Garten' });
    const sub = await alex.add({ title: 'Rasen', parentId: goal.id });
    await alex.send('DELETE', `/tasks/${sub.id}`);
    await alex.change(goal.id, { due: due('2026-07-01'), repeat: daily });
    expect((await alex.send('POST', `/trash/tasks/${sub.id}/restore`)).status).toBe(409);
    expect(await trash(alex)).toEqual(['Rasen']);
  });
});

describe('subtasks', () => {
  it('have their own person, date and status, and appear in the views', async () => {
    const { alex, bea, sub } = await setup();
    await alex.share(bea, 'view');
    await sub('Einladungen', { assigneeId: bea.id, due: due('2026-01-05') });
    const views = await Promise.all(
      ['/assigned', '/today?timeZone=UTC'].map(async (path) =>
        tasksSchema.parse(await (await bea.send('GET', path)).json()),
      ),
    );
    for (const view of views) {
      expect(view.map(({ title, parent }) => [title, parent?.title])).toEqual([
        ['Einladungen', 'Sommerfest'],
      ]);
    }
  });

  it('do not go deeper than allowed or into another list', async () => {
    const { alex, bea, place } = await setup();
    const { id } = (await (await alex.send('POST', '/lists', { name: 'Feste' })).json()) as Task;
    const wrong = [
      { listId: alex.listId, parentId: 'gibt-es-nicht', status: 404 },
      { listId: id, parentId: place.id, status: 400 },
    ];
    for (const { status, ...body } of wrong) {
      expect((await alex.send('POST', '/tasks', { title: 'X', ...body })).status).toBe(status);
    }
    const foreign = { title: 'X', listId: bea.listId, parentId: place.id };
    expect((await bea.send('POST', '/tasks', foreign)).status).toBe(404);
  });

  it('stay hidden from strangers and safe from viewers', async () => {
    const { alex, bea, cleo, goal, place, drinks } = await setup();
    await alex.share(bea, 'view');
    expect((await cleo.send('GET', `/tasks/${goal.id}`)).status).toBe(404);
    expect((await read(bea, goal)).subtasks).toHaveLength(2);
    const body = { title: 'X', listId: alex.listId, parentId: goal.id };
    expect((await bea.send('POST', '/tasks', body)).status).toBe(403);
    expect((await cleo.send('POST', '/tasks', body)).status).toBe(404);

    // Bea takes care of one step, so the question about the goal goes to somebody else.
    await alex.change(place.id, { assigneeId: bea.id });
    await complete(alex, drinks);
    expect((await complete(bea, place)).parent?.ready).toBe(false);
    expect((await bea.change(goal.id, { status: 'done' })).status).toBe(403);

    // Opening the step again would also open the goal, which Bea may not change.
    await complete(alex, goal);
    expect((await bea.change(place.id, { status: 'open' })).status).toBe(403);
    expect((await read(alex, goal)).task.status).toBe('done');
  });

  it('let a responsible viewer complete the goal, but not the steps of others', async () => {
    const { alex, bea, goal, place, drinks } = await setup();
    await alex.share(bea, 'view');
    await alex.change(goal.id, { assigneeId: bea.id });
    const all = { status: 'done', completeSubtasks: true } as const;
    expect((await bea.change(goal.id, all)).status).toBe(403);
    expect((await bea.change(goal.id, { status: 'done' })).status).toBe(409);
    await complete(alex, place);
    await complete(alex, drinks);
    await complete(bea, goal);
  });
});

describe('the order of subtasks', () => {
  it('is kept, with those that are done and those that are not named', async () => {
    const { alex, goal, place, drinks, sub } = await setup();
    const music = await sub('Musik');
    await complete(alex, place);
    const path = `/tasks/${goal.id}/subtasks/order`;
    const response = await alex.send('POST', path, { ids: [music.id, place.id] });
    expect(titles(tasksSchema.parse(await response.json()))).toEqual([
      'Musik',
      'Ort buchen',
      'Getränke',
    ]);
    expect(titles((await read(alex, goal)).subtasks)).toEqual(['Musik', 'Ort buchen', 'Getränke']);
    await alex.send('POST', path, { ids: [drinks.id, place.id, music.id] });
    expect(titles((await read(alex, goal)).subtasks)).toEqual(['Getränke', 'Ort buchen', 'Musik']);
  });

  it('refuses foreign tasks and people who may not edit', async () => {
    const { alex, bea, cleo, goal, place } = await setup();
    const path = `/tasks/${goal.id}/subtasks/order`;
    const other = await alex.add({ title: 'Kein Unterticket' });
    const foreign = await bea.add({ title: 'Fremd' });
    for (const { id } of [other, foreign, goal]) {
      // oxlint-disable-next-line no-await-in-loop -- one after the other is easier to read
      expect((await alex.send('POST', path, { ids: [id, place.id] })).status).toBe(404);
    }
    expect((await alex.send('POST', path, { ids: 'alle' })).status).toBe(400);
    await alex.share(bea, 'view');
    expect((await bea.send('POST', path, { ids: [place.id] })).status).toBe(403);
    expect((await cleo.send('POST', path, { ids: [place.id] })).status).toBe(404);
  });
});
