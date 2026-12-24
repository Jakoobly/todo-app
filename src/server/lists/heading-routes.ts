import { Hono } from 'hono';
import { changeGroupSchema, saveListSchema } from '../../shared/lists.ts';
import type { AppEnv } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import { readBody } from '../problem.ts';
import { changeGroup, createGroup, deleteGroup, listGroupsOf } from './groups.ts';
import { createSection, deleteSection, renameSection } from './sections.ts';

const invalidName = 'Bitte gib einen Namen mit höchstens 80 Zeichen ein';

/** Groups for lists and sections for tasks. */
export function createHeadingRoutes({ db }: { db: Database }) {
  const app = new Hono<AppEnv>();

  app.get('/groups', (c) => c.json(listGroupsOf(db, c.get('user').id)));

  app.post('/groups', async (c) => {
    const { name } = await readBody(c, saveListSchema, invalidName);
    return c.json(createGroup(db, c.get('user').id, name), 201);
  });

  app.patch('/groups/:id', async (c) => {
    const change = await readBody(c, changeGroupSchema, invalidName);
    return c.json(changeGroup(db, c.get('user').id, c.req.param('id'), change));
  });

  app.delete('/groups/:id', (c) => c.json(deleteGroup(db, c.get('user').id, c.req.param('id'))));

  app.post('/lists/:listId/sections', async (c) => {
    const { name } = await readBody(c, saveListSchema, invalidName);
    createSection(db, c.get('user').id, c.req.param('listId'), name);
    return c.json({ ok: true }, 201);
  });

  app.patch('/lists/:listId/sections/:id', async (c) => {
    const { name } = await readBody(c, saveListSchema, invalidName);
    renameSection(db, c.get('user').id, c.req.param(), name);
    return c.json({ ok: true });
  });

  app.delete('/lists/:listId/sections/:id', (c) => {
    deleteSection(db, c.get('user').id, c.req.param());
    return c.json({ ok: true });
  });

  return app;
}
