import { type Context, Hono } from 'hono';
import { orderSchema } from '../../shared/lists.ts';
import { createTaskSchema, updateTaskSchema } from '../../shared/tasks.ts';
import type { AppEnv } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import { createTask, listTasks, orderTasks, TaskError, trashTask, updateTask } from './tasks.ts';

const invalid = { error: 'Bitte prüfe deine Angaben' };
const noList = { error: 'Diese Liste gibt es nicht mehr' };
const noTask = { error: 'Diese Aufgabe gibt es nicht mehr' };

export function createTaskRoutes({ db }: { db: Database }) {
  const app = new Hono<AppEnv>();

  app.get('/lists/:id/tasks', (c) => {
    const found = listTasks(db, c.get('user').id, c.req.param('id'));
    return found ? c.json(found) : c.json(noList, 404);
  });

  app.post('/lists/:id/tasks/order', async (c) => {
    const input = orderSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: 'Ungültige Reihenfolge' }, 400);
    const userId = c.get('user').id;
    const listId = c.req.param('id');
    if (!orderTasks(db, userId, listId, input.data.ids)) return c.json(noTask, 404);
    return c.json(listTasks(db, userId, listId));
  });

  app.post('/tasks', async (c) => {
    const input = createTaskSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json(invalid, 400);
    return answer(c, () => {
      const task = createTask(db, c.get('user').id, input.data);
      return task ? c.json(task, 201) : c.json(noList, 404);
    });
  });

  app.patch('/tasks/:id', async (c) => {
    const input = updateTaskSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json(invalid, 400);
    return answer(c, () => {
      const task = updateTask(db, c.get('user').id, c.req.param('id'), input.data);
      return task ? c.json(task) : c.json(noTask, 404);
    });
  });

  app.delete('/tasks/:id', (c) =>
    trashTask(db, c.get('user').id, c.req.param('id')) ? c.json({ ok: true }) : c.json(noTask, 404),
  );

  return app;
}

function answer(c: Context<AppEnv>, action: () => Response): Response {
  try {
    return action();
  } catch (error) {
    if (error instanceof TaskError) return c.json({ error: error.message }, 400);
    throw error;
  }
}
