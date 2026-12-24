import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { maxImageBytes, maxPreviewBytes, newLinkSchema } from '../../shared/attachments.ts';
import { createRateLimiter } from '../auth/rate-limit.ts';
import type { AppEnv } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import { Problem, readBody } from '../problem.ts';
import { addImage, addLink, listAttachments, readImage, removeAttachment } from './attachments.ts';
import type { AttachmentFiles } from './files.ts';

/** The only address that takes more than a few kilobytes. */
export const isUpload = (method: string, path: string) =>
  method === 'POST' && /^\/api\/tasks\/[^/]+\/images$/.test(path);

/** A little more than the files, for the lines around them. */
export const uploadLimit = bodyLimit({
  maxSize: maxImageBytes + maxPreviewBytes + 16 * 1024,
  onError: () => {
    throw new Problem(413, 'Das Bild ist größer als 10 MB');
  },
});

type Options = { db: Database; files: AttachmentFiles };

export function createAttachmentRoutes(store: Options) {
  const { db } = store;
  const app = new Hono<AppEnv>();
  // Enough for the photos of a whole trip, but not for filling the disk in a night.
  const uploads = createRateLimiter({ max: 100, windowMs: 10 * 60_000 });

  app.get('/tasks/:id/attachments', (c) =>
    c.json(listAttachments(db, c.get('user').id, c.req.param('id'))),
  );

  app.post('/tasks/:id/links', async (c) => {
    const link = await readBody(c, newLinkSchema, 'Das ist keine vollständige Webadresse');
    addLink(db, c.get('user').id, c.req.param('id'), link);
    return c.json({ ok: true }, 201);
  });

  app.post('/tasks/:id/images', async (c) => {
    const userId = c.get('user').id;
    if (uploads.isBlocked(userId)) throw new Problem(429, 'Zu viele Bilder auf einmal');
    uploads.record(userId);
    const { image, preview } = await c.req.parseBody();
    if (!(image instanceof File) || !(preview instanceof File)) {
      throw new Problem(400, 'Es fehlt ein Bild');
    }
    await addImage(store, userId, c.req.param('id'), { image, preview });
    return c.json({ ok: true }, 201);
  });

  for (const kind of ['image', 'preview'] as const) {
    app.get(`/attachments/:id/${kind}`, async (c) => {
      const { bytes, type } = await readImage(store, c.get('user').id, c.req.param('id'), kind);
      return c.body(new Uint8Array(bytes), 200, { 'Content-Type': type });
    });
  }

  app.delete('/attachments/:id', async (c) => {
    await removeAttachment(store, c.get('user').id, c.req.param('id'));
    return c.json({ ok: true });
  });

  return app;
}
