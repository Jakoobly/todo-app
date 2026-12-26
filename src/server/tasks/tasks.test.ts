import { describe, expect, it } from 'vitest';
import { setupPeople as setup } from '../testing/people.ts';

const timeZone = 'Europe/Berlin';

const titles = (all: { title: string }[]) => all.map(({ title }) => title);

describe('tasks', () => {
  it('need nothing but a title', async () => {
    const { alex } = await setup();
    const task = await alex.add({ title: '  Blumen gießen ' });
    expect(task).toMatchObject({
      title: 'Blumen gießen',
      notes: '',
      priority: 'none',
      place: '',
      due: null,
      dueAt: null,
    });
    expect(await alex.tasks()).toEqual([task]);
  });

  it('change only the fields that are sent', async () => {
    const { alex } = await setup();
    const due = { date: '2027-01-15', time: null, timeZone, end: null };
    const task = await alex.add({ title: 'Paket', notes: 'Ausweis!', place: 'Post', due });
    const response = await alex.change(task.id, { priority: 'high' });
    expect(await response.json()).toEqual({ ...task, priority: 'high' });
    expect((await alex.change(task.id, {})).status).toBe(200);
    const cleared = await alex.change(task.id, { due: null });
    expect(await cleared.json()).toMatchObject({ due: null, dueAt: null, overdueAt: null });
  });

  it('are overdue the next day, after their time, or after their period', async () => {
    const { alex } = await setup();
    const date = '2027-03-27';
    const add = (time: string | null, end: { date: string; time: string } | null = null) =>
      alex.add({ title: 'Termin', due: { date, time, timeZone, end } });

    expect(await add(null)).toMatchObject({ overdueAt: '2027-03-27T23:00:00.000Z' });
    expect(await add('18:00')).toMatchObject({
      dueAt: '2027-03-27T17:00:00.000Z',
      overdueAt: '2027-03-27T17:00:00.000Z',
    });
    // Over midnight, and the clock changes in between.
    expect(await add('22:00', { date: '2027-03-28', time: '04:00' })).toMatchObject({
      dueAt: '2027-03-27T21:00:00.000Z',
      overdueAt: '2027-03-28T02:00:00.000Z',
    });
  });

  it('reject an end before the beginning, on creation and on change', async () => {
    const { alex } = await setup();
    const end = { date: '2027-01-15', time: '09:00' };
    const due = { date: '2027-01-15', time: '10:00', timeZone, end };
    const created = await alex.send('POST', '/tasks', { listId: alex.listId, title: 'x', due });
    expect(created.status).toBe(400);
    expect(await created.json()).toEqual({ error: 'Das Ende muss nach dem Beginn liegen' });
    const { id } = await alex.add({ title: 'Termin' });
    expect((await alex.change(id, { due })).status).toBe(400);
    expect(await alex.tasks()).toMatchObject([{ due: null }]);
  });

  it('move to the end of another list', async () => {
    const { alex } = await setup();
    const other = await (await alex.send('POST', '/lists', { name: 'Einkauf' })).json();
    await alex.add({ title: 'Milch', listId: other.id });
    const task = await alex.add({ title: 'Brot' });
    await alex.change(task.id, { listId: other.id });
    expect(titles(await alex.tasks())).toEqual([]);
    expect(titles(await alex.tasks(other.id))).toEqual(['Milch', 'Brot']);
  });

  it('remember their order', async () => {
    const { alex } = await setup();
    const a = await alex.add({ title: 'A' });
    const b = await alex.add({ title: 'B' });
    await alex.add({ title: 'Neu' });
    const response = await alex.send('POST', `/lists/${alex.listId}/tasks/order`, {
      ids: [b.id, a.id],
    });
    expect(response.status).toBe(200);
    expect(titles(await alex.tasks())).toEqual(['B', 'A', 'Neu']);
  });

  it('disappear when they or their list are deleted', async () => {
    const { alex } = await setup();
    const task = await alex.add({ title: 'Weg' });
    expect((await alex.send('DELETE', `/tasks/${task.id}`)).status).toBe(200);
    expect((await alex.send('DELETE', `/tasks/${task.id}`)).status).toBe(404);
    expect(await alex.tasks()).toEqual([]);

    const second = await alex.add({ title: 'Auch weg' });
    await alex.send('DELETE', `/lists/${alex.listId}`);
    expect((await alex.send('GET', `/lists/${alex.listId}/tasks`)).status).toBe(404);
    expect((await alex.change(second.id, { title: 'Doch da' })).status).toBe(404);
  });

  it('stay out of reach for everyone else', async () => {
    const { alex, bea } = await setup();
    const task = await alex.add({ title: 'Geheim' });
    const own = await bea.add({ title: 'Meins' });
    const attempts = [
      bea.send('GET', `/lists/${alex.listId}/tasks`),
      bea.send('POST', '/tasks', { listId: alex.listId, title: 'Untergeschoben' }),
      bea.change(task.id, { title: 'Gekapert' }),
      bea.change(task.id, { listId: bea.listId }),
      bea.change(own.id, { listId: alex.listId }),
      bea.send('DELETE', `/tasks/${task.id}`),
      bea.send('POST', `/lists/${alex.listId}/tasks/order`, { ids: [] }),
      bea.send('POST', `/lists/${bea.listId}/tasks/order`, { ids: [task.id] }),
    ];
    const statuses = (await Promise.all(attempts)).map(({ status }) => status);
    expect(statuses).toEqual(attempts.map(() => 404));
    expect(await alex.tasks()).toEqual([task]);
    expect(await bea.tasks()).toEqual([own]);
  });

  it.each([
    { title: '  ' },
    { title: 'x'.repeat(301) },
    { title: 'x', priority: 'urgent' },
    { title: 'x', due: { date: '2027-02-30', time: null, timeZone } },
    { title: 'x', due: { date: '2027-02-01', time: '18:00', timeZone: 'Mars/Olympus' } },
  ])('reject the input %j', async (body) => {
    const { alex } = await setup();
    const response = await alex.send('POST', '/tasks', { listId: alex.listId, ...body });
    expect(response.status).toBe(400);
  });
});

describe('a task that is sent again', () => {
  const id = '3f0c9d3e-6d0f-4a52-9b7e-0d5a1c2b3e4f';

  it('is created only once', async () => {
    const { alex } = await setup();
    const task = await alex.add({ id, title: 'Milch' });
    expect(task.id).toBe(id);
    expect(await alex.add({ id, title: 'Milch' })).toEqual(task);
    expect(await alex.tasks()).toEqual([task]);
  });

  it('neither shows nor changes a task of strangers', async () => {
    const { alex, bea } = await setup();
    const task = await alex.add({ id, title: 'Geheim' });
    const response = await bea.send('POST', '/tasks', { listId: bea.listId, id, title: 'Meins' });
    expect(response.status).toBe(404);
    expect(await alex.tasks()).toEqual([task]);
    expect(await bea.tasks()).toEqual([]);
  });

  it('needs a proper id', async () => {
    const { alex } = await setup();
    const body = { listId: alex.listId, id: '../x', title: 'Milch' };
    expect((await alex.send('POST', '/tasks', body)).status).toBe(400);
  });
});
