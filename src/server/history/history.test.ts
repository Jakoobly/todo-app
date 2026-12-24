import { readFileSync } from 'node:fs';
import { count } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { attachmentsSchema } from '../../shared/attachments.ts';
import { commentsSchema } from '../../shared/comments.ts';
import { historyPageSchema } from '../../shared/history.ts';
import { comments, events, tasks } from '../db/schema.ts';
import { deleteRemovedPeople, removePerson } from '../people/people.ts';
import { emptyOldTrash } from '../tasks/archive.ts';
import { setupPeople, type TestPerson } from '../testing/people.ts';

const day = 24 * 60 * 60_000;
const timeZone = 'Europe/Berlin';

async function setup() {
  const app = await setupPeople();
  await app.alex.share(app.bea, 'edit');
  return {
    ...app,
    total: () => app.db.select({ total: count() }).from(events).get()?.total ?? 0,
  };
}

const read = async (person: TestPerson, path: string) => {
  const response = await person.send('GET', `${path}/history`);
  expect(response.status).toBe(200);
  return historyPageSchema.parse(await response.json()).entries;
};

describe('every change', () => {
  it('writes exactly one entry', async () => {
    const { alex, bea, cleo, db, total } = await setup();
    const list = `/lists/${alex.listId}`;
    const a = await alex.add({ title: 'A' });
    const b = await alex.add({ title: 'B' });
    const other = await (await alex.send('POST', '/lists', { name: 'Privat' })).json();
    const due = { date: '2035-01-02', time: null, timeZone, end: null };
    const repeat = { unit: 'day', every: 1, weekdays: [], from: 'due', until: null, times: null };
    const comment = async () =>
      commentsSchema.parse(await (await alex.send('GET', `/tasks/${a.id}/comments`)).json())[0]?.id;

    const section = async () =>
      (await alex.lists()).find(({ id }) => id === alex.listId)?.sections[0]?.id;

    const attached = async () =>
      attachmentsSchema.parse(await (await bea.send('GET', `/tasks/${a.id}/attachments`)).json());
    const link = async () => (await attached()).links[0]?.id;
    const image = async () => (await attached()).images[0]?.id;
    const file = new File(
      [readFileSync(new URL('../attachments/fixtures/photo.jpg', import.meta.url))],
      'x',
    );
    const photo = new FormData();
    photo.append('image', file);
    photo.append('preview', file);

    const actions: [string, () => Response | Promise<Response>][] = [
      ['list.created', () => alex.send('POST', '/lists', { name: 'Neu' })],
      ['list.renamed', () => bea.send('PATCH', list, { name: 'Gemeinsam' })],
      [
        'member.added',
        () => alex.send('POST', `${list}/members`, { userId: cleo.id, role: 'edit' }),
      ],
      ['member.role', () => alex.send('PATCH', `${list}/members/${cleo.id}`, { role: 'view' })],
      ['member.left', () => cleo.send('DELETE', `${list}/members/${cleo.id}`)],
      ['link.created', () => alex.send('POST', `${list}/link`, { role: 'view' })],
      ['link.revoked', () => alex.send('DELETE', `${list}/link`)],
      ['task.created', () => bea.send('POST', '/tasks', { listId: alex.listId, title: 'C' })],
      ['list.ordered', () => bea.send('POST', `${list}/tasks/order`, { ids: [b.id, a.id] })],
      ['section.created', () => bea.send('POST', `${list}/sections`, { name: 'Eins' })],
      [
        'section.renamed',
        async () => bea.send('PATCH', `${list}/sections/${await section()}`, { name: 'Zwei' }),
      ],
      ['task.changed', async () => bea.change(b.id, { sectionId: (await section()) ?? '' })],
      ['section.deleted', async () => bea.send('DELETE', `${list}/sections/${await section()}`)],
      ['task.changed', () => bea.change(a.id, { title: 'A2', notes: 'Neu', priority: 'high' })],
      ['task.changed', () => bea.change(a.id, { assigneeId: bea.id })],
      ['task.changed', () => alex.send('PATCH', `/tasks/${a.id}`, { due, repeat })],
      ['task.changed', () => bea.change(a.id, { status: 'done' })],
      ['task.changed', () => bea.change(a.id, { status: 'open' })],
      ['comment.added', () => alex.send('POST', `/tasks/${a.id}/comments`, { text: 'Hallo' })],
      [
        'comment.edited',
        async () => alex.send('PATCH', `/comments/${await comment()}`, { text: 'Hi' }),
      ],
      ['comment.deleted', async () => alex.send('DELETE', `/comments/${await comment()}`)],
      ['url.added', () => bea.send('POST', `/tasks/${a.id}/links`, { url: 'https://example.org' })],
      ['url.removed', async () => bea.send('DELETE', `/attachments/${await link()}`)],
      ['image.added', () => bea.send('POST', `/tasks/${a.id}/images`, photo)],
      ['image.removed', async () => bea.send('DELETE', `/attachments/${await image()}`)],
      ['task.deleted', () => bea.send('DELETE', `/tasks/${a.id}`)],
      ['task.restored', () => alex.send('POST', `/trash/tasks/${a.id}/restore`)],
      ['task.changed', () => alex.change(a.id, { listId: other.id })],
      ['member.removed', () => alex.send('DELETE', `${list}/members/${bea.id}`)],
      ['list.deleted', () => alex.send('DELETE', list)],
      ['list.restored', () => alex.send('POST', `/trash${list}/restore`)],
    ];
    for (const [kind, act] of actions) {
      const before = total();
      // oxlint-disable-next-line no-await-in-loop -- the order matters
      expect((await act()).status, kind).toBeLessThan(300);
      expect(total(), kind).toBe(before + 1);
    }
    const written = db.select().from(events).all().slice(-actions.length);
    expect(written.map(({ kind }) => kind)).toEqual(actions.map(([kind]) => kind));
  });

  it('writes nothing when it is refused, broken off or changes nothing', async () => {
    const { alex, bea, cleo, db, total } = await setup();
    const { id } = await alex.add({ title: 'A' });
    const before = total();
    const list = `/lists/${alex.listId}`;
    const due = {
      date: '2035-01-02',
      time: '10:00',
      timeZone,
      end: { date: '2035-01-01', time: '10:00' },
    };
    await alex.change(id, { title: 'Neu', due });
    await alex.change(id, { title: 'Neu', assigneeId: cleo.id });
    await cleo.change(id, { title: 'Fremd' });
    await bea.send('DELETE', list);
    await alex.change(id, {});
    await alex.change(id, { title: 'A', status: 'open' });
    await alex.send('PATCH', list, { name: 'Aufgaben' });
    await alex.send('POST', `${list}/tasks/order`, { ids: [id] });
    await alex.send('DELETE', `${list}/link`);
    expect(total()).toBe(before);

    // The change itself must not survive either when its entry cannot be written.
    db.$client.exec(
      "create trigger broken before insert on events begin select raise(abort, 'no'); end",
    );
    expect((await alex.change(id, { title: 'Halb' })).status).toBe(500);
    expect((await alex.send('POST', `/tasks/${id}/comments`, { text: 'Halb' })).status).toBe(500);
    expect(await alex.tasks()).toMatchObject([{ title: 'A' }]);
    expect(db.select().from(comments).all()).toEqual([]);
  });
});

describe('entries', () => {
  it('tell who changed what, with the old and the new value', async () => {
    const { alex, bea } = await setup();
    const from = { date: '2035-01-02', time: null, timeZone, end: null };
    const to = { ...from, date: '2035-01-03', time: '18:00' };
    const { id } = await alex.add({ title: 'Grillen', due: from });
    await bea.change(id, { due: to, assigneeId: bea.id });
    const [entry] = await read(alex, `/tasks/${id}`);
    expect(entry).toMatchObject({
      kind: 'task.changed',
      actor: 'Bea',
      task: 'Grillen',
      changes: [
        { field: 'assignee', from: null, to: 'Bea' },
        { field: 'due', from, to },
      ],
    });
    expect((await read(bea, `/lists/${alex.listId}`)).map(({ kind }) => kind)).toEqual([
      'task.changed',
      'task.created',
      'member.added',
    ]);
  });

  it('cannot be changed or deleted, not even in the database', async () => {
    const { alex, db } = await setup();
    await alex.add({ title: 'A' });
    expect(() => db.update(events).set({ taskTitle: 'Gefälscht' }).run()).toThrow();
    expect(() => db.update(events).set({ actorId: alex.id }).run()).toThrow();
    expect(() => db.delete(events).run()).toThrow();
    for (const method of ['POST', 'PATCH', 'PUT', 'DELETE']) {
      // oxlint-disable-next-line no-await-in-loop -- names the method that fails
      const response = await alex.send(method, `/lists/${alex.listId}/history`);
      expect(response.status, method).toBe(404);
    }
  });

  it('are hidden from strangers and from the time before sharing', async () => {
    const { alex, bea, cleo } = await setupPeople();
    const { id } = await alex.add({ title: 'Geschenk für Bea', notes: 'Buch' });
    await alex.change(id, { title: 'Geschenk', notes: '' });
    expect(await read(alex, `/lists/${alex.listId}`)).toEqual([]);
    await new Promise((resolve) => {
      setTimeout(resolve, 5);
    });
    await alex.share(bea, 'view');
    expect((await read(bea, `/lists/${alex.listId}`)).map(({ kind }) => kind)).toEqual([
      'member.added',
    ]);
    expect(await read(bea, `/tasks/${id}`)).toEqual([]);
    for (const path of [`/lists/${alex.listId}`, `/tasks/${id}`]) {
      // oxlint-disable-next-line no-await-in-loop -- names the path that fails
      expect((await cleo.send('GET', `${path}/history`)).status, path).toBe(404);
    }
  });

  it('do not reveal where a task went', async () => {
    const { alex, bea } = await setup();
    const other = await (await alex.send('POST', '/lists', { name: 'Überraschung' })).json();
    const { id } = await alex.add({ title: 'Torte' });
    await alex.change(id, { listId: other.id, notes: 'Nicht verraten' });
    await alex.change(id, { title: 'Geheime Torte' });
    const entries = await read(bea, `/lists/${alex.listId}`);
    expect(entries[0]).toMatchObject({
      task: 'Torte',
      changes: [{ field: 'list', from: null, to: null }],
    });
    expect(JSON.stringify(entries)).not.toMatch(/Überraschung|verraten|Geheime/);
  });

  it('disappear with the task and lose the name with the account', async () => {
    const { alex, bea, cleo, db, total } = await setup();
    const { id } = await bea.add({ title: 'A', listId: alex.listId });
    await alex.send('DELETE', `/tasks/${id}`);
    removePerson(db, bea.id);
    await alex.share(cleo, 'view');
    deleteRemovedPeople(db, new Date(Date.now() + 31 * day));
    const kept = db.select().from(events).all();
    expect(kept.filter(({ actorId }) => actorId === bea.id)).toEqual([]);
    const before = total();
    emptyOldTrash(db, new Date(Date.now() + 31 * day));
    expect(db.select().from(tasks).all()).toEqual([]);
    expect(total()).toBe(before - 2);
  });

  it('come in pages', async () => {
    const { alex } = await setup();
    for (let index = 0; index < 60; index += 1) {
      // oxlint-disable-next-line no-await-in-loop -- one after the other
      await alex.add({ title: String(index) });
    }
    const path = `/lists/${alex.listId}/history`;
    const page = async (query = '') =>
      historyPageSchema.parse(await (await alex.send('GET', path + query)).json());
    const first = await page();
    expect(first).toMatchObject({ hasMore: true });
    expect(first.entries).toHaveLength(50);
    const second = await page(`?before=${first.entries.at(-1)?.id}`);
    expect(second.hasMore).toBe(false);
    expect(second.entries.map(({ kind }) => kind)).toEqual([
      ...Array.from({ length: 10 }, () => 'task.created'),
      'member.added',
    ]);
    expect((await alex.send('GET', `${path}?before=x`)).status).toBe(400);
  });
});
