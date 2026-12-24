import { describe, expect, it } from 'vitest';
import { type Task, tagsSchema, taskPageSchema, tasksSchema } from '../../shared/tasks.ts';
import { tags } from '../db/schema.ts';
import { setupPeople, type TestPerson } from '../testing/people.ts';
import { emptyOldTrash } from './archive.ts';

const known = async (person: TestPerson, listId = person.listId) =>
  tagsSchema.parse(await (await person.send('GET', `/lists/${listId}/tags`)).json());
const titles = (tasks: Task[]) => tasks.map(({ title }) => title);
const search = async (person: TestPerson, q: string) => {
  const response = await person.send('GET', `/search?${new URLSearchParams({ q })}`);
  return titles(taskPageSchema.parse(await response.json()).tasks);
};
const flagged = async (person: TestPerson) =>
  titles(tasksSchema.parse(await (await person.send('GET', '/flagged')).json()));

describe('tags', () => {
  it('are the same in upper and lower case and keep their first spelling', async () => {
    const { alex } = await setupPeople();
    const a = await alex.add({ title: 'A', tags: ['Größe'] });
    const b = await alex.add({ title: 'B', tags: ['#GRÖSSE', 'größe', ' GRÖßE ', 'neu'] });
    expect(a.tags).toEqual(['Größe']);
    // "ß" has no other case, so writing it as "SS" makes another tag.
    expect(b.tags).toEqual(['GRÖSSE', 'Größe', 'neu']);
    expect(await known(alex)).toEqual(['GRÖSSE', 'Größe', 'neu']);
  });

  it('belong to the list and are suggested only there', async () => {
    const { alex, bea, cleo } = await setupPeople();
    await alex.share(bea, 'view');
    await alex.add({ title: 'A', tags: ['Einkauf'] });
    expect(await known(bea, alex.listId)).toEqual(['Einkauf']);
    expect(await known(bea)).toEqual([]);
    expect((await cleo.send('GET', `/lists/${alex.listId}/tags`)).status).toBe(404);
  });

  it('disappear with the last task that has them', async () => {
    const { db, alex } = await setupPeople();
    const a = await alex.add({ title: 'A', tags: ['eins', 'zwei'] });
    await alex.change(a.id, { tags: ['zwei'] });
    expect(await known(alex)).toEqual(['zwei']);
    // The trash can still give the task back.
    await alex.send('DELETE', `/tasks/${a.id}`);
    expect(await known(alex)).toEqual(['zwei']);
    emptyOldTrash(db, new Date(Date.now() + 31 * 24 * 60 * 60_000));
    expect(db.select().from(tags).all()).toEqual([]);
  });

  it('follow a task and its subtasks into another list', async () => {
    const { alex } = await setupPeople();
    const goal = await alex.add({ title: 'Fest', tags: ['Party'] });
    await alex.add({ title: 'Musik', parentId: goal.id, tags: ['laut'] });
    const { id } = (await (await alex.send('POST', '/lists', { name: 'Neu' })).json()) as Task;
    await alex.add({ title: 'X', listId: id, tags: ['party'] });
    await alex.change(goal.id, { listId: id });
    expect(await known(alex)).toEqual([]);
    expect(await known(alex, id)).toEqual(['laut', 'party']);
    expect(await search(alex, '#laut')).toEqual(['Musik']);
  });

  it('are found by the search, with and without the sign', async () => {
    const { alex, bea } = await setupPeople();
    await alex.add({ title: 'Milch', tags: ['Einkauf', 'Kühlschrank'] });
    await alex.add({ title: 'Brot' });
    for (const text of ['einkauf', '#Einkauf', 'kuhl', 'milch #ein']) {
      // oxlint-disable-next-line no-await-in-loop -- few and quick
      expect(await search(alex, text), text).toEqual(['Milch']);
    }
    // Not across the border between two tags.
    expect(await search(alex, 'einkaufkühl')).toEqual([]);
    expect(await search(bea, 'einkauf')).toEqual([]);
  });

  it.each([
    { tags: ['x'.repeat(31)] },
    { tags: ['#'] },
    { tags: Array(11).fill('a') },
    { icon: 'skull' },
  ])('refuse %j', async (change) => {
    const { alex } = await setupPeople();
    const { id } = await alex.add({ title: 'A' });
    expect((await alex.send('PATCH', `/tasks/${id}`, change)).status).toBe(400);
  });
});

describe('flag and symbol', () => {
  it('count for all members, and only open tasks are listed', async () => {
    const { alex, bea, cleo } = await setupPeople();
    await alex.share(bea, 'view');
    const a = await alex.add({ title: 'A', icon: 'cake' });
    expect(a).toMatchObject({ icon: 'cake', flagged: false });
    await alex.change(a.id, { flagged: true });
    expect(await flagged(alex)).toEqual(['A']);
    expect(await flagged(bea)).toEqual(['A']);
    expect(await flagged(cleo)).toEqual([]);
    expect((await bea.change(a.id, { flagged: false })).status).toBe(403);
    await alex.change(a.id, { status: 'done' });
    expect(await flagged(alex)).toEqual([]);
  });

  it('are passed on to the next one of a series, like the tags', async () => {
    const { alex } = await setupPeople();
    const { id } = await alex.add({
      title: 'Müll',
      icon: 'trash-2',
      flagged: true,
      tags: ['Haus'],
      due: { date: '2026-07-01', time: null, timeZone: 'Europe/Berlin', end: null },
      repeat: { unit: 'day', every: 1, weekdays: [], from: 'due', until: null, times: null },
    });
    await alex.change(id, { status: 'done' });
    expect(await alex.tasks()).toMatchObject([{ icon: 'trash-2', flagged: true, tags: ['Haus'] }]);
    // Untouched, so it goes away when the first one is opened again.
    await alex.change(id, { status: 'open' });
    expect(await alex.tasks()).toMatchObject([{ id }]);
  });
});
