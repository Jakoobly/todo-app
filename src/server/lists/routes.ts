import { Hono } from 'hono';
import { chooseGroupSchema, orderSchema, saveListSchema } from '../../shared/lists.ts';
import type { AppEnv } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import { readBody } from '../problem.ts';
import { chooseGroup, createList, listLists, orderLists, renameList, trashList } from './lists.ts';

const invalidName = 'Bitte gib einen Namen mit höchstens 80 Zeichen ein';

export function createListRoutes({ db }: { db: Database }) {
  const app = new Hono<AppEnv>();

  app.get('/', (c) => c.json(listLists(db, c.get('user').id)));

  app.post('/', async (c) => {
    const { name } = await readBody(c, saveListSchema, invalidName);
    return c.json(createList(db, c.get('user').id, name), 201);
  });

  app.post('/order', async (c) => {
    const order = await readBody(c, orderSchema, 'Ungültige Reihenfolge');
    return c.json(orderLists(db, c.get('user').id, order));
  });

  app.post('/:id/group', async (c) => {
    const { groupId } = await readBody(c, chooseGroupSchema, 'Ungültige Gruppe');
    return c.json(chooseGroup(db, c.get('user').id, c.req.param('id'), groupId));
  });

  app.patch('/:id', async (c) => {
    const { name } = await readBody(c, saveListSchema, invalidName);
    return c.json(renameList(db, c.get('user').id, c.req.param('id'), name));
  });

  app.delete('/:id', (c) => {
    trashList(db, c.get('user').id, c.req.param('id'));
    return c.json({ ok: true });
  });

  return app;
}
