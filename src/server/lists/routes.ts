import { Hono } from 'hono';
import { orderSchema, saveListSchema } from '../../shared/lists.ts';
import type { AppEnv } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import { createList, listLists, orderLists, renameList, trashList } from './lists.ts';

const notFound = { error: 'Diese Liste gibt es nicht mehr' };
const invalidName = { error: 'Bitte gib einen Namen mit höchstens 80 Zeichen ein' };

export function createListRoutes({ db }: { db: Database }) {
  const app = new Hono<AppEnv>();

  app.get('/', (c) => c.json(listLists(db, c.get('user').id)));

  app.post('/', async (c) => {
    const input = saveListSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json(invalidName, 400);
    return c.json(createList(db, c.get('user').id, input.data.name), 201);
  });

  app.post('/order', async (c) => {
    const input = orderSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: 'Ungültige Reihenfolge' }, 400);
    const { id: userId } = c.get('user');
    if (!orderLists(db, userId, input.data.ids)) return c.json(notFound, 404);
    return c.json(listLists(db, userId));
  });

  app.patch('/:id', async (c) => {
    const input = saveListSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json(invalidName, 400);
    const list = renameList(db, c.get('user').id, c.req.param('id'), input.data.name);
    return list ? c.json(list) : c.json(notFound, 404);
  });

  app.delete('/:id', (c) =>
    trashList(db, c.get('user').id, c.req.param('id'))
      ? c.json({ ok: true })
      : c.json(notFound, 404),
  );

  return app;
}
