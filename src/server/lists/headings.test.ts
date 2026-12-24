import { describe, expect, it } from 'vitest';
import { groupsSchema, type Order } from '../../shared/lists.ts';
import { removePerson } from '../people/people.ts';
import { setupPeople, type TestPerson } from '../testing/people.ts';

const groups = async (person: TestPerson) =>
  groupsSchema.parse(await (await person.send('GET', '/groups')).json());

async function addGroup(person: TestPerson, name: string) {
  const response = await person.send('POST', '/groups', { name });
  expect(response.status).toBe(201);
  return groupsSchema.parse(await response.json()).at(-1)?.id ?? '';
}

const sections = async (person: TestPerson, listId = person.listId) =>
  (await person.lists()).find(({ id }) => id === listId)?.sections ?? [];

async function addSection(person: TestPerson, name: string) {
  const response = await person.send('POST', `/lists/${person.listId}/sections`, { name });
  expect(response.status).toBe(201);
  return (await sections(person)).at(-1)?.id ?? '';
}

describe('groups', () => {
  it('hold lists together and lose none when deleted', async () => {
    const { alex } = await setupPeople();
    const home = await addGroup(alex, ' Zuhause ');
    const put = await alex.send('POST', `/lists/${alex.listId}/group`, { groupId: home });
    expect(await put.json()).toMatchObject({ groupId: home });
    await alex.send('PATCH', `/groups/${home}`, { collapsed: true });
    expect(await groups(alex)).toEqual([{ id: home, name: 'Zuhause', collapsed: true }]);
    await alex.send('PATCH', `/groups/${home}`, { name: 'Haus' });
    expect(await groups(alex)).toEqual([{ id: home, name: 'Haus', collapsed: true }]);

    await alex.add({ title: 'Bleibt' });
    expect((await alex.send('DELETE', `/groups/${home}`)).status).toBe(200);
    expect(await groups(alex)).toEqual([]);
    expect(await alex.lists()).toMatchObject([{ id: alex.listId, groupId: null }]);
    expect(await alex.tasks()).toHaveLength(1);
  });

  it('are invisible to others, also around a shared list', async () => {
    const { alex, bea } = await setupPeople();
    await alex.share(bea, 'view');
    const [ofAlex, ofBea] = [await addGroup(alex, 'Alex'), await addGroup(bea, 'Bea')];
    const choose = (person: TestPerson, groupId: string) =>
      person.send('POST', `/lists/${alex.listId}/group`, { groupId });
    await choose(alex, ofAlex);
    expect((await bea.lists()).map(({ groupId }) => groupId)).toEqual([null, null]);
    // Even the right to view is enough, because it only concerns the own overview.
    expect((await choose(bea, ofBea)).status).toBe(200);
    expect((await alex.lists())[0]?.groupId).toBe(ofAlex);

    expect((await groups(bea)).map(({ name }) => name)).toEqual(['Bea']);
    expect((await choose(bea, ofAlex)).status).toBe(404);
    expect((await bea.send('PATCH', `/groups/${ofAlex}`, { name: 'X' })).status).toBe(404);
    expect((await bea.send('DELETE', `/groups/${ofAlex}`)).status).toBe(404);
    const own = await bea.send('POST', `/lists/${bea.listId}/group`, { groupId: ofAlex });
    expect(own.status).toBe(404);
  });

  it('are sorted together with the lists', async () => {
    const { alex, bea } = await setupPeople();
    await bea.share(alex, 'view');
    const [one, two] = [await addGroup(alex, 'Eins'), await addGroup(alex, 'Zwei')];
    const order: Order = {
      ids: [bea.listId, alex.listId],
      headings: [two, one],
      under: { [bea.listId]: two, [alex.listId]: null },
    };
    expect((await alex.send('POST', '/lists/order', order)).status).toBe(200);
    expect((await alex.lists()).map(({ id, groupId }) => [id, groupId])).toEqual([
      [bea.listId, two],
      [alex.listId, null],
    ]);
    expect((await groups(alex)).map(({ name }) => name)).toEqual(['Zwei', 'Eins']);

    const foreign = await addGroup(bea, 'Fremd');
    const wrong = [
      { ids: [], under: { [alex.listId]: foreign } },
      { ids: [], headings: [foreign] },
      { ids: [], under: { 'gibt-es-nicht': one } },
    ];
    for (const body of wrong) {
      // oxlint-disable-next-line no-await-in-loop -- few and quick
      expect((await alex.send('POST', '/lists/order', body)).status).toBe(404);
    }
  });

  it('stay with the member who takes over a list', async () => {
    const { db, alex, bea } = await setupPeople();
    await alex.share(bea, 'edit');
    const [ofAlex, ofBea] = [await addGroup(alex, 'Alex'), await addGroup(bea, 'Bea')];
    await alex.send('POST', `/lists/${alex.listId}/group`, { groupId: ofAlex });
    await bea.send('POST', `/lists/${alex.listId}/group`, { groupId: ofBea });
    removePerson(db, alex.id);
    expect((await bea.lists()).find(({ id }) => id === alex.listId)).toMatchObject({
      role: 'owner',
      groupId: ofBea,
    });
  });
});

describe('sections', () => {
  it('are the same for everyone and lose no task when deleted', async () => {
    const { alex, bea } = await setupPeople();
    await alex.share(bea, 'view');
    const id = await addSection(alex, 'Obst');
    const task = await alex.add({ title: 'Äpfel', sectionId: id });
    expect(await sections(bea, alex.listId)).toEqual([{ id, name: 'Obst' }]);
    expect((await bea.tasks(alex.listId))[0]?.sectionId).toBe(id);

    const path = `/lists/${alex.listId}/sections/${id}`;
    await alex.send('PATCH', path, { name: 'Obst und Gemüse' });
    expect((await sections(alex))[0]?.name).toBe('Obst und Gemüse');
    await alex.send('DELETE', path);
    expect(await sections(alex)).toEqual([]);
    expect(await alex.tasks()).toMatchObject([{ id: task.id, sectionId: null }]);
  });

  it('can only be changed by those who may edit the list', async () => {
    const { alex, bea, cleo } = await setupPeople();
    await alex.share(bea, 'view');
    const id = await addSection(alex, 'Obst');
    const path = `/lists/${alex.listId}/sections`;
    for (const [person, status] of [
      [bea, 403],
      [cleo, 404],
    ] as const) {
      // oxlint-disable-next-line no-await-in-loop -- few and quick
      const responses = await Promise.all([
        person.send('POST', path, { name: 'X' }),
        person.send('PATCH', `${path}/${id}`, { name: 'X' }),
        person.send('DELETE', `${path}/${id}`),
      ]);
      expect(responses.map((response) => response.status)).toEqual([status, status, status]);
    }
    // A section of another list does not count as part of the own one.
    const own = `/lists/${cleo.listId}/sections/${id}`;
    expect((await cleo.send('DELETE', own)).status).toBe(404);
    const body = { listId: cleo.listId, title: 'X', sectionId: id };
    expect((await cleo.send('POST', '/tasks', body)).status).toBe(404);
    expect((await sections(alex)).map(({ name }) => name)).toEqual(['Obst']);
  });

  it('are sorted together with the tasks', async () => {
    const { alex } = await setupPeople();
    const [fruit, drinks] = [await addSection(alex, 'Obst'), await addSection(alex, 'Getränke')];
    const a = await alex.add({ title: 'A' });
    const b = await alex.add({ title: 'B', sectionId: fruit });
    const order: Order = {
      ids: [b.id, a.id],
      headings: [drinks, fruit],
      under: { [a.id]: fruit, [b.id]: null },
    };
    expect((await alex.send('POST', `/lists/${alex.listId}/tasks/order`, order)).status).toBe(200);
    expect((await alex.tasks()).map(({ title, sectionId }) => [title, sectionId])).toEqual([
      ['B', null],
      ['A', fruit],
    ]);
    expect((await sections(alex)).map(({ name }) => name)).toEqual(['Getränke', 'Obst']);
  });

  it('do not follow a task into another list or to its goal', async () => {
    const { alex } = await setupPeople();
    const id = await addSection(alex, 'Obst');
    const task = await alex.add({ title: 'A', sectionId: id });
    const sub = await alex.add({ title: 'B', sectionId: id, parentId: task.id });
    expect(sub.sectionId).toBeNull();
    expect((await alex.change(sub.id, { sectionId: id })).status).toBe(400);
    const other = (await (await alex.send('POST', '/lists', { name: 'Neu' })).json()) as {
      id: string;
    };
    await alex.change(task.id, { listId: other.id });
    expect(await alex.tasks(other.id)).toMatchObject([{ id: task.id, sectionId: null }]);
  });
});
