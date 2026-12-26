import { type Context, Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import { translate } from '../i18n/translate.ts';
import { Problem } from '../problem.ts';
import { requireTask } from '../tasks/tasks.ts';
import { readHistory } from './history.ts';

const pageSchema = z.object({ before: z.coerce.number().int().positive().optional() });

function readPage(c: Context): number | undefined {
  const input = pageSchema.safeParse(c.req.query());
  if (!input.success) throw new Problem(400, 'pageInvalid');
  return input.data.before;
}

/** There is deliberately no way to change or delete entries. */
export function createHistoryRoutes({ db }: { db: Database }) {
  const app = new Hono<AppEnv>();

  app.get('/lists/:id/history', (c) =>
    c.json(
      readHistory(
        db,
        c.get('user').id,
        { listId: c.req.param('id'), formerMember: translate(c, 'formerMember') },
        readPage(c),
      ),
    ),
  );

  app.get('/tasks/:id/history', (c) => {
    const { id: userId } = c.get('user');
    const { id: taskId, listId } = requireTask(db, userId, c.req.param('id'), 'view');
    return c.json(
      readHistory(
        db,
        userId,
        { listId, taskId, formerMember: translate(c, 'formerMember') },
        readPage(c),
      ),
    );
  });

  return app;
}
