import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import { listArchive, listTrash, restoreList, restoreTask } from './archive.ts';

const pageSchema = z.object({ offset: z.coerce.number().int().min(0).max(1_000_000).default(0) });
const gone = { error: 'Das liegt nicht mehr im Papierkorb' };

export function createArchiveRoutes({ db }: { db: Database }) {
  const app = new Hono<AppEnv>();

  app.get('/archive', (c) => {
    const input = pageSchema.safeParse(c.req.query());
    if (!input.success) return c.json({ error: 'Ungültige Seite' }, 400);
    return c.json(listArchive(db, c.get('user').id, input.data.offset));
  });

  app.get('/trash', (c) => c.json(listTrash(db, c.get('user').id)));

  app.post('/trash/lists/:id/restore', (c) =>
    restoreList(db, c.get('user').id, c.req.param('id')) ? c.json({ ok: true }) : c.json(gone, 404),
  );

  app.post('/trash/tasks/:id/restore', (c) =>
    restoreTask(db, c.get('user').id, c.req.param('id')) ? c.json({ ok: true }) : c.json(gone, 404),
  );

  return app;
}
