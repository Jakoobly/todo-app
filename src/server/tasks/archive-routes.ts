import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import { listArchive, listTrash, restoreList, restoreTask } from './archive.ts';
import { translate } from '../i18n/translate.ts';

const pageSchema = z.object({ offset: z.coerce.number().int().min(0).max(1_000_000).default(0) });

export function createArchiveRoutes({ db }: { db: Database }) {
  const app = new Hono<AppEnv>();

  app.get('/archive', (c) => {
    const input = pageSchema.safeParse(c.req.query());
    if (!input.success) return c.json({ error: translate(c, 'pageInvalid') }, 400);
    return c.json(listArchive(db, c.get('user').id, input.data.offset));
  });

  app.get('/trash', (c) => c.json(listTrash(db, c.get('user').id)));

  app.post('/trash/lists/:id/restore', (c) => {
    restoreList(db, c.get('user').id, c.req.param('id'));
    return c.json({ ok: true });
  });

  app.post('/trash/tasks/:id/restore', (c) => {
    restoreTask(db, c.get('user').id, c.req.param('id'));
    return c.json({ ok: true });
  });

  return app;
}
