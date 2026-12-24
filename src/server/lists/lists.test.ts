import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { listSchema, listsSchema } from '../../shared/lists.ts';
import { lists, tasks } from '../db/schema.ts';
import { createTestApp } from '../testing/app.ts';

async function setup() {
  const app = createTestApp();
  const [alex, bea] = [await app.member('Alex'), await app.member('Bea')];
  const as = (cookie: string) => {
    const send = (method: string, path: string, body?: unknown) =>
      app.request(`/api/lists${path}`, { method, cookie, body });
    return {
      send,
      all: async () => listsSchema.parse(await (await send('GET', '')).json()),
      create: async (name: string) =>
        listSchema.parse(await (await send('POST', '', { name })).json()),
    };
  };
  return { ...app, alex: as(alex.cookie), bea: as(bea.cookie) };
}

const names = (all: { name: string }[]) => all.map(({ name }) => name);

describe('lists', () => {
  it('start with "Aufgaben" and can be added, renamed and deleted', async () => {
    const { alex } = await setup();
    expect(names(await alex.all())).toEqual(['Aufgaben']);

    const { id } = await alex.create('  Einkauf ');
    expect(names(await alex.all())).toEqual(['Aufgaben', 'Einkauf']);

    const renamed = await alex.send('PATCH', `/${id}`, { name: 'Wocheneinkauf' });
    expect(await renamed.json()).toMatchObject({ id, name: 'Wocheneinkauf', role: 'owner' });

    expect((await alex.send('DELETE', `/${id}`)).status).toBe(200);
    expect(names(await alex.all())).toEqual(['Aufgaben']);
    expect((await alex.send('DELETE', `/${id}`)).status).toBe(404);
    expect((await alex.send('PATCH', `/${id}`, { name: 'Weg' })).status).toBe(404);
  });

  it('keep their tasks in the trash', async () => {
    const { db, alex } = await setup();
    const { id } = await alex.create('Garten');
    db.insert(tasks).values({ listId: id, title: 'Rasen mähen' }).run();
    await alex.send('DELETE', `/${id}`);
    expect(db.select().from(lists).where(eq(lists.id, id)).get()?.deletedAt).toBeInstanceOf(Date);
    expect(db.select().from(tasks).where(eq(tasks.listId, id)).all()).toHaveLength(1);
  });

  it('remember their order, also when another device added one', async () => {
    const { alex } = await setup();
    const [start] = await alex.all();
    const a = await alex.create('A');
    const b = await alex.create('B');
    await alex.create('Neu vom Handy');
    const order = [b.id, start?.id, a.id];
    expect((await alex.send('POST', '/order', { ids: order })).status).toBe(200);
    expect(names(await alex.all())).toEqual(['B', 'Aufgaben', 'A', 'Neu vom Handy']);
    await alex.create('Zuletzt');
    expect(names(await alex.all()).at(-1)).toBe('Zuletzt');
  });

  it('stay hidden from everyone else', async () => {
    const { alex, bea } = await setup();
    const { id } = await alex.create('Privat');
    expect(names(await bea.all())).toEqual(['Aufgaben']);
    expect((await bea.send('PATCH', `/${id}`, { name: 'Gekapert' })).status).toBe(404);
    expect((await bea.send('DELETE', `/${id}`)).status).toBe(404);
    expect((await bea.send('POST', '/order', { ids: [id] })).status).toBe(404);
    // A foreign id looks exactly like one that never existed.
    const foreign = await bea.send('DELETE', `/${id}`);
    const unknown = await bea.send('DELETE', '/gibt-es-nicht');
    expect(await foreign.json()).toEqual(await unknown.json());
    expect(names(await alex.all())).toEqual(['Aufgaben', 'Privat']);
  });

  it.each([{}, { name: ' ' }, { name: 'x'.repeat(81) }, { name: 5 }])(
    'reject the input %j',
    async (body) => {
      const { alex } = await setup();
      expect((await alex.send('POST', '', body)).status).toBe(400);
    },
  );

  it('take their owner from the session, never from the input', async () => {
    const { db, alex, bea } = await setup();
    const beaId = db.select().from(lists).all()[1]?.ownerId;
    await alex.send('POST', '', { name: 'Untergeschoben', ownerId: beaId });
    expect(names(await bea.all())).toEqual(['Aufgaben']);
  });
});
