import { describe, expect, it } from 'vitest';
import { createdShareLinkSchema, sharePreviewSchema } from '../../shared/lists.ts';
import { contactsSchema } from '../../shared/people.ts';
import { trashSchema } from '../../shared/tasks.ts';
import { listMembers, shareLinks } from '../db/schema.ts';
import { removePerson } from '../people/people.ts';
import { setupPeople, type TestPerson } from '../testing/people.ts';

const names = (all: { name: string }[]) => all.map(({ name }) => name);

async function createLink(owner: TestPerson, role = 'edit') {
  const response = await owner.send('POST', `/lists/${owner.listId}/link`, { role });
  expect(response.status).toBe(201);
  const { url } = createdShareLinkSchema.parse(await response.json());
  expect(url).toMatch(/^http:\/\/localhost:3000\/teilen#.{40,}$/);
  return url.split('#')[1] ?? '';
}
const countTrash = async (person: TestPerson) =>
  trashSchema.parse(await (await person.send('GET', '/trash')).json()).tasks.length;
const join = (person: TestPerson, token: string) =>
  person.send('POST', '/share-links/join', { token });

/** Every action on a list and its tasks, with the lowest role that may do it. */
const actions: [string, 'view' | 'edit' | 'owner', (p: Attempt) => Response | Promise<Response>][] =
  [
    ['read tasks', 'view', ({ by, list }) => by.send('GET', `/lists/${list}/tasks`)],
    [
      'add a task',
      'edit',
      ({ by, list }) => by.send('POST', '/tasks', { listId: list, title: 'x' }),
    ],
    ['change a task', 'edit', ({ by, task }) => by.change(task, { title: 'Neu' })],
    ['complete a task', 'edit', ({ by, task }) => by.change(task, { status: 'done' })],
    ['take a task out', 'edit', ({ by, task }) => by.change(task, { listId: by.listId })],
    [
      'sort tasks',
      'edit',
      ({ by, list }) => by.send('POST', `/lists/${list}/tasks/order`, { ids: [] }),
    ],
    ['delete a task', 'edit', ({ by, task }) => by.send('DELETE', `/tasks/${task}`)],
    [
      'restore a task',
      'edit',
      ({ by, trashed }) => by.send('POST', `/trash/tasks/${trashed}/restore`),
    ],
    ['rename', 'edit', ({ by, list }) => by.send('PATCH', `/lists/${list}`, { name: 'Neu' })],
    ['delete the list', 'owner', ({ by, list }) => by.send('DELETE', `/lists/${list}`)],
    [
      'add a member',
      'owner',
      ({ by, list, cleo }) =>
        by.send('POST', `/lists/${list}/members`, { userId: cleo, role: 'edit' }),
    ],
    [
      'change a role',
      'owner',
      ({ by, list, dana }) => by.send('PATCH', `/lists/${list}/members/${dana}`, { role: 'edit' }),
    ],
    [
      'remove a member',
      'owner',
      ({ by, list, dana }) => by.send('DELETE', `/lists/${list}/members/${dana}`),
    ],
    ['read the link', 'owner', ({ by, list }) => by.send('GET', `/lists/${list}/link`)],
    [
      'create a link',
      'owner',
      ({ by, list }) => by.send('POST', `/lists/${list}/link`, { role: 'edit' }),
    ],
    ['revoke the link', 'owner', ({ by, list }) => by.send('DELETE', `/lists/${list}/link`)],
  ];
type Attempt = {
  by: TestPerson;
  list: string;
  task: string;
  trashed: string;
  cleo: string;
  dana: string;
};

const rank = { stranger: -1, view: 0, edit: 1, owner: 2 };

describe('rights in a shared list', () => {
  it.each(actions)('to %s need at least "%s"', async (_name, needed, act) => {
    const { alex, bea, cleo, member } = await setupPeople();
    const { id: dana } = await member('Dana');
    await alex.share({ id: dana }, 'view');
    for (const role of ['stranger', 'view', 'edit', 'owner'] as const) {
      // oxlint-disable no-await-in-loop -- each role needs a fresh state
      if (role === 'view') await alex.share(bea, 'view');
      if (role === 'edit') {
        await alex.send('PATCH', `/lists/${alex.listId}/members/${bea.id}`, { role: 'edit' });
      }
      const { id: task } = await alex.add({ title: 'Aufgabe' });
      const { id: trashed } = await alex.add({ title: 'Gelöscht' });
      await alex.send('DELETE', `/tasks/${trashed}`);
      const by = role === 'owner' ? alex : bea;
      const attempt = { by, list: alex.listId, task, trashed, cleo: cleo.id, dana };
      const { status } = await act(attempt);
      // oxlint-enable no-await-in-loop
      if (role === 'stranger') expect(status, role).toBe(404);
      else if (rank[role] < rank[needed]) expect(status, role).toBe(403);
      else expect(status, role).toBeLessThan(300);
    }
  });

  it('write refused attempts to the log', async () => {
    const { alex, bea, logEvent } = await setupPeople();
    await alex.share(bea, 'view');
    await bea.send('POST', '/tasks', { listId: alex.listId, title: 'x' });
    expect(logEvent).toHaveBeenCalledWith('access.denied', { userId: bea.id, path: '/api/tasks' });
  });

  it('do not let anyone copy tasks into a list they can only see', async () => {
    const { alex, bea } = await setupPeople();
    await alex.share(bea, 'view');
    const { id } = await bea.add({ title: 'Meins' });
    expect((await bea.change(id, { listId: alex.listId })).status).toBe(403);
  });

  it('change with the next request', async () => {
    const { alex, bea } = await setupPeople();
    await alex.share(bea, 'edit');
    const add = () => bea.send('POST', '/tasks', { listId: alex.listId, title: 'x' });
    expect((await add()).status).toBe(201);
    const path = `/lists/${alex.listId}/members/${bea.id}`;
    await alex.send('PATCH', path, { role: 'view' });
    expect((await add()).status).toBe(403);
    await alex.send('DELETE', path);
    expect((await add()).status).toBe(404);
    expect(names(await bea.lists())).toEqual(['Aufgaben']);
  });

  it('hide deleted tasks from those who cannot bring them back', async () => {
    const { alex, bea, cleo } = await setupPeople();
    await alex.share(bea, 'view');
    await alex.share(cleo, 'edit');
    const { id } = await alex.add({ title: 'Weg' });
    await alex.send('DELETE', `/tasks/${id}`);
    expect(await Promise.all([alex, bea, cleo].map(countTrash))).toEqual([1, 0, 1]);
  });
});

describe('sharing', () => {
  it('shows the members and keeps everything else private', async () => {
    const { alex, bea, cleo } = await setupPeople();
    await alex.send('POST', '/lists', { name: 'Privat' });
    await alex.share(bea, 'edit');
    const [, shared] = await bea.lists();
    expect(shared).toEqual({
      id: alex.listId,
      name: 'Aufgaben',
      role: 'edit',
      groupId: null,
      sections: [],
      members: [
        { id: alex.id, name: 'Alex', role: 'owner' },
        { id: bea.id, name: 'Bea', role: 'edit' },
      ],
    });
    expect(await bea.lists()).toHaveLength(2);
    expect(await cleo.lists()).toHaveLength(1);
  });

  it('offers the names of the others, but no addresses', async () => {
    const { alex } = await setupPeople();
    const people: unknown = await (await alex.send('GET', '/people')).json();
    expect(names(contactsSchema.parse(people))).toEqual(['Bea', 'Cleo']);
    expect(JSON.stringify(people)).not.toContain('@');
  });

  it('refuses the owner, duplicates and unknown people', async () => {
    const { alex, bea } = await setupPeople();
    const add = async (userId: string) =>
      (await alex.send('POST', `/lists/${alex.listId}/members`, { userId, role: 'view' })).status;
    expect(await add(alex.id)).toBe(409);
    expect(await add(bea.id)).toBe(201);
    expect(await add(bea.id)).toBe(409);
    expect(await add('gibt-es-nicht')).toBe(404);
    const body = { userId: bea.id, role: 'owner' };
    expect((await alex.send('POST', `/lists/${alex.listId}/members`, body)).status).toBe(400);
  });

  it('can be left by members, but not by the owner', async () => {
    const { alex, bea } = await setupPeople();
    await alex.share(bea, 'view');
    const leave = async (person: TestPerson) =>
      (await person.send('DELETE', `/lists/${alex.listId}/members/${person.id}`)).status;
    expect(await leave(bea)).toBe(200);
    expect(await bea.lists()).toHaveLength(1);
    expect(await leave(bea)).toBe(404);
    expect(await leave(alex)).toBe(400);
  });

  it('gives everyone an order of their own', async () => {
    const { alex, bea } = await setupPeople();
    await alex.send('POST', '/lists', { name: 'Privat' });
    await alex.share(bea, 'view');
    const before = await alex.lists();
    const ids = (await bea.lists()).map(({ id }) => id).toReversed();
    await bea.send('POST', '/lists/order', { ids });
    expect((await bea.lists()).map(({ id }) => id)).toEqual(ids);
    expect(await alex.lists()).toEqual(before);
  });

  it('pauses while the list is in the trash', async () => {
    const { alex, bea } = await setupPeople();
    await alex.share(bea, 'edit');
    await alex.send('DELETE', `/lists/${alex.listId}`);
    expect(await bea.lists()).toHaveLength(1);
    expect((await bea.send('POST', `/trash/lists/${alex.listId}/restore`)).status).toBe(404);
    await alex.send('POST', `/trash/lists/${alex.listId}/restore`);
    expect(await bea.lists()).toHaveLength(2);
  });
});

describe('share links', () => {
  it('need an account, show what they open and work for several people', async () => {
    const { alex, bea, cleo, request, db } = await setupPeople();
    const token = await createLink(alex, 'view');
    expect(db.select().from(shareLinks).get()?.tokenHash).not.toContain(token);
    for (const path of ['check', 'join']) {
      const url = `/api/share-links/${path}`;
      // oxlint-disable-next-line no-await-in-loop -- names the path that fails
      expect((await request(url, { method: 'POST', body: { token } })).status, path).toBe(401);
    }

    const check = await bea.send('POST', '/share-links/check', { token });
    expect(sharePreviewSchema.parse(await check.json())).toEqual({
      listId: alex.listId,
      name: 'Aufgaben',
      ownerName: 'Alex',
      role: 'view',
      joined: false,
    });
    expect(await bea.lists()).toHaveLength(1);
    expect((await join(bea, token)).status).toBe(200);
    expect((await join(cleo, token)).status).toBe(200);
    expect((await alex.lists())[0]?.members).toHaveLength(3);
  });

  it('stop working when they are revoked, replaced or the list is deleted', async () => {
    const { alex, bea } = await setupPeople();
    const revoked = await createLink(alex);
    await alex.send('DELETE', `/lists/${alex.listId}/link`);
    expect((await join(bea, revoked)).status).toBe(404);
    const replaced = await createLink(alex);
    const current = await createLink(alex);
    expect((await join(bea, replaced)).status).toBe(404);
    await alex.send('DELETE', `/lists/${alex.listId}`);
    expect((await join(bea, current)).status).toBe(404);
    expect(await bea.lists()).toHaveLength(1);
  });

  it('never raise the right of a member', async () => {
    const { alex, bea } = await setupPeople();
    await alex.share(bea, 'view');
    const token = await createLink(alex, 'edit');
    expect((await join(bea, token)).status).toBe(200);
    expect((await join(alex, token)).status).toBe(200);
    expect((await bea.lists()).at(-1)?.role).toBe('view');
  });

  it.each(['remove', 'restrict'])('end when the owner has to %s someone', async (action) => {
    const { alex, bea } = await setupPeople();
    const token = await createLink(alex, 'edit');
    await join(bea, token);
    const path = `/lists/${alex.listId}/members/${bea.id}`;
    if (action === 'remove') await alex.send('DELETE', path);
    else await alex.send('PATCH', path, { role: 'view' });
    await bea.send('DELETE', path);
    expect((await join(bea, token)).status).toBe(404);
  });
});

describe('removing a person', () => {
  it('gives shared lists to the first member who can edit', async () => {
    const { alex, bea, cleo, db } = await setupPeople();
    await alex.share(bea, 'view');
    await alex.share(cleo, 'edit');
    await alex.add({ title: 'Bleibt' });
    const token = await createLink(alex);
    db.transaction((tx) =>
      tx
        .update(listMembers)
        .set({ createdAt: new Date(0) })
        .run(),
    );
    removePerson(db, alex.id);
    const shared = (await cleo.lists()).find(({ id }) => id === alex.listId);
    expect(shared).toMatchObject({ role: 'owner', members: [{ name: 'Cleo' }, { name: 'Bea' }] });
    expect(await bea.tasks(alex.listId)).toHaveLength(1);
    expect((await join(bea, token)).status).toBe(404);
  });

  it('gives them to the first member if nobody can edit', async () => {
    const { alex, bea, cleo, db } = await setupPeople();
    await alex.share(cleo, 'view');
    db.update(listMembers)
      .set({ createdAt: new Date(0) })
      .run();
    await alex.share(bea, 'view');
    removePerson(db, alex.id);
    expect((await cleo.lists()).at(-1)?.role).toBe('owner');
  });

  it('takes the person out of the lists of others', async () => {
    const { alex, bea, db } = await setupPeople();
    await alex.share(bea, 'edit');
    removePerson(db, bea.id);
    expect((await alex.lists())[0]?.members).toHaveLength(1);
  });
});
