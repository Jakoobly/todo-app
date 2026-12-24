import { Hono } from 'hono';
import { orderSchema } from '../../shared/lists.ts';
import { createTaskSchema, updateTaskSchema } from '../../shared/tasks.ts';
import type { AppEnv } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import { readBody } from '../problem.ts';
import { listCandidates } from './dependencies.ts';
import { listTags } from './tags.ts';
import { createTask, listTasks, orderTasks, readTask, trashTask, updateTask } from './tasks.ts';

const invalid = 'Bitte prüfe deine Angaben';

export function createTaskRoutes({ db }: { db: Database }) {
  const app = new Hono<AppEnv>();

  app.get('/lists/:id/tasks', (c) => c.json(listTasks(db, c.get('user').id, c.req.param('id'))));

  app.post('/lists/:id/tasks/order', async (c) => {
    const order = await readBody(c, orderSchema, 'Ungültige Reihenfolge');
    return c.json(orderTasks(db, c.get('user').id, c.req.param('id'), order));
  });

  app.post('/tasks', async (c) => {
    const input = await readBody(c, createTaskSchema, invalid);
    return c.json(createTask(db, c.get('user').id, input), 201);
  });

  app.get('/tasks/:id', (c) => c.json(readTask(db, c.get('user').id, c.req.param('id'))));

  app.get('/lists/:id/tags', (c) => c.json(listTags(db, c.get('user').id, c.req.param('id'))));

  app.get('/tasks/:id/candidates', (c) =>
    c.json(listCandidates(db, c.get('user').id, c.req.param('id'))),
  );

  app.patch('/tasks/:id', async (c) => {
    const input = await readBody(c, updateTaskSchema, invalid);
    return c.json(updateTask(db, c.get('user').id, c.req.param('id'), input));
  });

  app.delete('/tasks/:id', (c) => {
    trashTask(db, c.get('user').id, c.req.param('id'));
    return c.json({ ok: true });
  });

  return app;
}
