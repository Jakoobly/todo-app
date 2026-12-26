import { Hono } from 'hono';
import { z } from 'zod';
import { timeZoneSchema } from '../../shared/due.ts';
import { createRateLimiter } from '../auth/rate-limit.ts';
import type { AppEnv } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import {
  countDoneToday,
  listAssigned,
  listFlagged,
  listPlanned,
  listToday,
  searchTasks,
} from './views.ts';
import { translate } from '../i18n/translate.ts';

const viewSchema = z.object({ timeZone: timeZoneSchema });
const searchSchema = z.object({
  q: z.string().max(200),
  archive: z.stringbool().default(false),
});

export function createViewRoutes({ db }: { db: Database }) {
  const app = new Hono<AppEnv>();
  // Searching reads every task of a person. This is far more than typing needs.
  const searches = createRateLimiter({ max: 240, windowMs: 60_000 });

  for (const [path, list] of [
    ['/today', listToday],
    ['/planned', listPlanned],
  ] as const) {
    app.get(path, (c) => {
      const input = viewSchema.safeParse(c.req.query());
      if (!input.success) return c.json({ error: translate(c, 'timeZoneUnknown') }, 400);
      return c.json(list(db, c.get('user').id, input.data.timeZone));
    });
  }

  app.get('/today/done', (c) => {
    const input = viewSchema.safeParse(c.req.query());
    if (!input.success) return c.json({ error: translate(c, 'timeZoneUnknown') }, 400);
    return c.json({ count: countDoneToday(db, c.get('user').id, input.data.timeZone) });
  });

  app.get('/assigned', (c) => c.json(listAssigned(db, c.get('user').id)));

  app.get('/flagged', (c) => c.json(listFlagged(db, c.get('user').id)));

  app.get('/search', (c) => {
    const input = searchSchema.safeParse(c.req.query());
    if (!input.success) return c.json({ error: translate(c, 'searchTooLong') }, 400);
    const userId = c.get('user').id;
    if (searches.isBlocked(userId)) return c.json({ error: translate(c, 'tooManyRequests') }, 429);
    searches.record(userId);
    return c.json(searchTasks(db, userId, { text: input.data.q, archive: input.data.archive }));
  });

  return app;
}
