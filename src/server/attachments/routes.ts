import { Hono } from 'hono';
import { newLinkSchema } from '../../shared/attachments.ts';
import type { AppEnv } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import { readBody } from '../problem.ts';
import { addLink, listAttachments, removeAttachment } from './attachments.ts';

export function createAttachmentRoutes({ db }: { db: Database }) {
  const app = new Hono<AppEnv>();

  app.get('/tasks/:id/attachments', (c) =>
    c.json(listAttachments(db, c.get('user').id, c.req.param('id'))),
  );

  app.post('/tasks/:id/links', async (c) => {
    const link = await readBody(c, newLinkSchema, 'Das ist keine vollständige Webadresse');
    addLink(db, c.get('user').id, c.req.param('id'), link);
    return c.json({ ok: true }, 201);
  });

  app.delete('/attachments/:id', (c) => {
    removeAttachment(db, c.get('user').id, c.req.param('id'));
    return c.json({ ok: true });
  });

  return app;
}
