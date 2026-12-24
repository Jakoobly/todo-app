import { Hono } from 'hono';
import { z } from 'zod';
import { addMemberSchema, changeRoleSchema } from '../../shared/lists.ts';
import { tokenSchema } from '../../shared/people.ts';
import type { AppEnv, LogEvent } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import { readBody } from '../problem.ts';
import {
  addMember,
  changeRole,
  createShareLink,
  findShareLink,
  joinByLink,
  listContacts,
  previewShareLink,
  removeMember,
  revokeShareLink,
} from './sharing.ts';

type Options = { db: Database; appUrl: string; logEvent: LogEvent };

const invalid = 'Bitte prüfe deine Angaben';
const linkSchema = z.object({ token: tokenSchema });
const invalidLink = 'Dieser Link ist ungültig. Prüfe, ob du ihn vollständig kopiert hast.';

export function createSharingRoutes({ db, appUrl, logEvent }: Options) {
  const app = new Hono<AppEnv>();

  app.get('/people', (c) => c.json(listContacts(db, c.get('user').id)));

  app.post('/lists/:id/members', async (c) => {
    const input = await readBody(c, addMemberSchema, invalid);
    addMember(db, c.get('user').id, c.req.param('id'), input);
    logEvent('list.member-added', { userId: c.get('user').id });
    return c.json({ ok: true }, 201);
  });

  app.patch('/lists/:id/members/:userId', async (c) => {
    const { role } = await readBody(c, changeRoleSchema, invalid);
    const { id, userId } = c.req.param();
    changeRole(db, c.get('user').id, id, { userId, role });
    logEvent('list.role-changed', { userId: c.get('user').id });
    return c.json({ ok: true });
  });

  app.delete('/lists/:id/members/:userId', (c) => {
    const { id, userId } = c.req.param();
    removeMember(db, c.get('user').id, id, userId);
    logEvent('list.member-removed', { userId: c.get('user').id });
    return c.json({ ok: true });
  });

  app.get('/lists/:id/link', (c) => c.json(findShareLink(db, c.get('user').id, c.req.param('id'))));

  app.post('/lists/:id/link', async (c) => {
    const { role } = await readBody(c, changeRoleSchema, invalid);
    const link = createShareLink(db, c.get('user').id, { listId: c.req.param('id'), role, appUrl });
    logEvent('list.link-created', { userId: c.get('user').id });
    return c.json(link, 201);
  });

  app.delete('/lists/:id/link', (c) => {
    revokeShareLink(db, c.get('user').id, c.req.param('id'));
    logEvent('list.link-revoked', { userId: c.get('user').id });
    return c.json({ ok: true });
  });

  app.post('/share-links/check', async (c) => {
    const { token } = await readBody(c, linkSchema, invalidLink);
    return c.json(previewShareLink(db, c.get('user').id, token));
  });

  app.post('/share-links/join', async (c) => {
    const { token } = await readBody(c, linkSchema, invalidLink);
    const joined = joinByLink(db, c.get('user').id, token);
    logEvent('list.joined', { userId: c.get('user').id });
    return c.json(joined);
  });

  return app;
}
