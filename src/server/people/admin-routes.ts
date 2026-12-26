import { Hono } from 'hono';
import { createInvitationSchema } from '../../shared/people.ts';
import type { AppEnv, LogEvent } from '../auth/routes.ts';
import type { BackupJob } from '../backup/job.ts';
import type { Database } from '../db/database.ts';
import { Problem } from '../problem.ts';
import { createLink, createResetLink, revokeInvitation } from './links.ts';
import { findPerson, listOpenInvitations, listPeople, removePerson } from './people.ts';
import { translate } from '../i18n/translate.ts';

type Options = { db: Database; backup: BackupJob; appUrl: string; logEvent: LogEvent };

export function createAdminRoutes({ db, backup, appUrl, logEvent }: Options) {
  const app = new Hono<AppEnv>();

  app.use(async (c, next) => {
    const user = c.get('user');
    if (user.role === 'admin') return next();
    logEvent('access.denied', { userId: user.id, path: c.req.path });
    return c.json({ error: translate(c, 'adminOnly') }, 403);
  });

  app.get('/people', (c) =>
    c.json({ people: listPeople(db), invitations: listOpenInvitations(db) }),
  );

  app.post('/invitations', async (c) => {
    const input = createInvitationSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: translate(c, 'noteTooLong') }, 400);
    logEvent('invitation.created', { userId: c.get('user').id });
    return c.json(createLink(db, { kind: 'invitation', label: input.data.label, appUrl }), 201);
  });

  app.delete('/invitations/:id', (c) => {
    if (!revokeInvitation(db, c.req.param('id'))) throw new Problem(404, 'notFound');
    logEvent('invitation.revoked', { userId: c.get('user').id });
    return c.json({ ok: true });
  });

  app.post('/people/:id/reset-link', (c) => {
    const person = findPerson(db, c.req.param('id'));
    if (!person) throw new Problem(404, 'notFound');
    logEvent('password.reset-link-created', { userId: person.id });
    return c.json(createResetLink(db, person.id, appUrl), 201);
  });

  app.delete('/people/:id', (c) => {
    const person = findPerson(db, c.req.param('id'));
    if (!person) throw new Problem(404, 'notFound');
    if (person.role === 'admin') {
      return c.json({ error: translate(c, 'adminStays') }, 400);
    }
    removePerson(db, person.id);
    logEvent('person.removed', { userId: person.id });
    return c.json({ ok: true });
  });

  app.get('/backup', async (c) => c.json(await backup.status()));

  app.post('/backup', async (c) => {
    await backup.run();
    return c.json(await backup.status());
  });

  return app;
}
