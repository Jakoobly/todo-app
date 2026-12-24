import { describe, expect, it } from 'vitest';
import { type Status, tasksSchema } from '../../shared/tasks.ts';
import { tasks } from '../db/schema.ts';
import { removePerson } from '../people/people.ts';
import { setupPeople, type TestPerson } from '../testing/people.ts';

const timeZone = 'Europe/Berlin';
const today = () => Temporal.Now.plainDateISO(timeZone).toString();

const titlesIn = async (person: TestPerson, view: 'today' | 'assigned') => {
  const response = await person.send('GET', `/${view}?timeZone=${encodeURIComponent(timeZone)}`);
  return tasksSchema.parse(await response.json()).map(({ title }) => title);
};

async function setupShared(role: 'view' | 'edit' = 'edit') {
  const app = await setupPeople();
  await app.alex.share(app.bea, role);
  return app;
}

describe('the assignee', () => {
  it('is the owner in private lists and nobody at first in shared ones', async () => {
    const { alex, bea } = await setupPeople();
    const task = await alex.add({ title: 'Blumen' });
    expect(task.assigneeId).toBe(alex.id);
    await alex.share(bea, 'view');
    expect(await alex.tasks()).toMatchObject([{ assigneeId: null }]);
  });

  it('has to take part in the list', async () => {
    const { alex, bea, cleo } = await setupShared('view');
    const body = { listId: alex.listId, title: 'x', assigneeId: cleo.id };
    expect((await alex.send('POST', '/tasks', body)).status).toBe(400);
    const { id } = await alex.add({ title: 'Einkaufen', assigneeId: bea.id });
    for (const assigneeId of [cleo.id, 'gibt-es-nicht']) {
      // oxlint-disable-next-line no-await-in-loop -- one attempt after the other
      const response = await alex.change(id, { assigneeId });
      expect(response.status).toBe(400);
      expect(response.headers.get('content-type')).toContain('json');
    }
    expect(await alex.tasks()).toMatchObject([{ assigneeId: bea.id }]);
  });

  it('is cleared when the person leaves, is removed or loses the account', async () => {
    const { alex, bea, cleo, db } = await setupShared();
    await alex.share(cleo, 'edit');
    const add = (person: TestPerson) => alex.add({ title: person.name, assigneeId: person.id });
    const stored = () => db.select().from(tasks).all();
    const trashed = await add(bea);
    await add(bea);
    await alex.send('DELETE', `/tasks/${trashed.id}`);
    await add(cleo);
    await add(alex);

    await bea.send('DELETE', `/lists/${alex.listId}/members/${bea.id}`);
    expect(stored().filter(({ assigneeId }) => assigneeId === bea.id)).toEqual([]);
    expect(stored().filter(({ assigneeId }) => assigneeId === null)).toHaveLength(2);

    removePerson(db, alex.id);
    expect(stored().filter(({ assigneeId }) => assigneeId === alex.id)).toEqual([]);
    expect(stored().filter(({ assigneeId }) => assigneeId === cleo.id)).toHaveLength(1);
  });

  it('does not follow a task into a list without the person', async () => {
    const { alex, bea } = await setupShared();
    const other = await (await alex.send('POST', '/lists', { name: 'Privat' })).json();
    const { id } = await alex.add({ title: 'Umzug', assigneeId: bea.id });
    const moved = await alex.change(id, { listId: other.id });
    expect(await moved.json()).toMatchObject({ assigneeId: alex.id });
  });

  it('stays the same when a task repeats', async () => {
    const { alex, bea } = await setupShared();
    const { id } = await alex.add({
      title: 'Müll',
      assigneeId: bea.id,
      due: { date: '2035-01-02', time: null, timeZone },
      repeat: { unit: 'week', every: 1, weekdays: [], from: 'due', until: null, times: null },
    });
    await alex.change(id, { status: 'done' });
    expect(await alex.tasks()).toMatchObject([{ title: 'Müll', assigneeId: bea.id }]);
  });

  it('may set the status even with a right to view only, but nothing else', async () => {
    const { alex, bea } = await setupShared('view');
    const own = await alex.add({ title: 'Für Bea', assigneeId: bea.id });
    const other = await alex.add({ title: 'Für alle' });
    const set = async (id: string, status: Status) => (await bea.change(id, { status })).status;
    expect(await set(own.id, 'in_progress')).toBe(200);
    expect(await set(own.id, 'done')).toBe(200);
    expect(await set(own.id, 'open')).toBe(200);
    expect(await set(other.id, 'done')).toBe(403);
    expect((await bea.change(own.id, { status: 'done', title: 'Neu' })).status).toBe(403);
    expect((await bea.change(own.id, { assigneeId: null })).status).toBe(403);
    expect((await bea.change(own.id, {})).status).toBe(403);
  });
});

describe('views for several people', () => {
  it('show own and free tasks under "Heute"', async () => {
    const { alex, bea } = await setupShared();
    const due = { date: today(), time: null, timeZone };
    await alex.add({ title: 'Frei', due });
    await alex.add({ title: 'Alex', due, assigneeId: alex.id });
    await alex.add({ title: 'Bea', due, assigneeId: bea.id });
    await bea.add({ title: 'Privat', due });
    expect((await titlesIn(alex, 'today')).toSorted()).toEqual(['Alex', 'Frei']);
    expect((await titlesIn(bea, 'today')).toSorted()).toEqual(['Bea', 'Frei', 'Privat']);
  });

  it('collect open tasks from shared lists under "Mir zugewiesen"', async () => {
    const { alex, bea, cleo } = await setupShared();
    await bea.add({ title: 'Privat' });
    await alex.add({ title: 'Ohne Datum', assigneeId: bea.id });
    const due = { date: '2035-01-02', time: null, timeZone };
    await alex.add({ title: 'Mit Datum', assigneeId: bea.id, due });
    const done = await alex.add({ title: 'Erledigt', assigneeId: bea.id });
    await alex.change(done.id, { status: 'done' });
    await alex.add({ title: 'Für Alex', assigneeId: alex.id });
    expect(await titlesIn(bea, 'assigned')).toEqual(['Mit Datum', 'Ohne Datum']);
    expect(await titlesIn(cleo, 'assigned')).toEqual([]);
  });
});
