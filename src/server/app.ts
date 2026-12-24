import { randomUUID } from 'node:crypto';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { csrf } from 'hono/csrf';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import type { Health } from '../shared/health.ts';
import type { AttachmentFiles } from './attachments/files.ts';
import { createAttachmentRoutes, isUpload, uploadLimit } from './attachments/routes.ts';
import type { Auth } from './auth/auth.ts';
import { type AppEnv, createAccountRoutes, type LogEvent, requireUser } from './auth/routes.ts';
import type { BackupJob } from './backup/job.ts';
import { createCommentRoutes } from './comments/routes.ts';
import type { Database } from './db/database.ts';
import { Problem } from './problem.ts';
import { createHistoryRoutes } from './history/routes.ts';
import { createHeadingRoutes } from './lists/heading-routes.ts';
import { createListRoutes } from './lists/routes.ts';
import { createSharingRoutes } from './lists/sharing-routes.ts';
import { createArchiveRoutes } from './tasks/archive-routes.ts';
import { createViewRoutes } from './tasks/view-routes.ts';
import { createTaskRoutes } from './tasks/routes.ts';
import { createAdminRoutes } from './people/admin-routes.ts';
import { createLinkRoutes } from './people/link-routes.ts';

type AppOptions = {
  /** Directory of the built web client. */
  webRoot: string;
  auth: Auth;
  db: Database;
  /** Where uploaded pictures are kept. */
  files: AttachmentFiles;
  backup: BackupJob;
  /** Public address of the app, used in links. */
  appUrl: string;
  /** Addresses that may send changes, against cross-site request forgery. */
  allowedOrigins: string[];
  logEvent: LogEvent;
  logError: (errorId: string, error: Error) => void;
  /** Only set while the push test of ticket S1-06 is running. */
  pushProbe?: Hono | undefined;
};

export function createApp(options: AppOptions): Hono<AppEnv> {
  const {
    webRoot,
    auth,
    db,
    files,
    backup,
    appUrl,
    allowedOrigins,
    logEvent,
    logError,
    pushProbe,
  } = options;
  const app = new Hono<AppEnv>();

  app.use(
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
      referrerPolicy: 'same-origin',
      permissionsPolicy: { camera: [], microphone: [], geolocation: [], payment: [] },
    }),
  );

  app.use('/api/*', async (c, next) => {
    c.header('Cache-Control', 'no-store');
    await next();
  });

  app.use('/api/*', csrf({ origin: allowedOrigins }));
  const requestLimit = bodyLimit({ maxSize: 64 * 1024 });
  app.use('/api/*', (c, next) =>
    (isUpload(c.req.method, c.req.path) ? uploadLimit : requestLimit)(c, next),
  );
  app.use('/api/*', requireUser(auth, logEvent));

  app.get('/api/health', (c) => c.json({ status: 'ok' } satisfies Health));
  app.route('/api', createAccountRoutes({ auth, db, logEvent }));
  app.route('/api', createLinkRoutes({ auth, db, logEvent }));
  app.route('/api/admin', createAdminRoutes({ db, backup, appUrl, logEvent }));
  app.route('/api/lists', createListRoutes({ db }));
  app.route('/api', createHeadingRoutes({ db }));
  app.route('/api', createSharingRoutes({ db, appUrl, logEvent }));
  app.route('/api', createTaskRoutes({ db }));
  app.route('/api', createCommentRoutes({ db }));
  app.route('/api', createAttachmentRoutes({ db, files }));
  app.route('/api', createHistoryRoutes({ db }));
  app.route('/api', createArchiveRoutes({ db }));
  app.route('/api', createViewRoutes({ db }));
  if (pushProbe) app.route('/api/probe/push', pushProbe);
  app.all('/api/*', (c) => c.json({ error: 'Nicht gefunden' }, 404));

  app.use(async (c, next) => {
    await next();
    if (c.req.path.startsWith('/api/')) return;
    // Files in /assets carry a hash in their name. Everything else is checked on every visit, so
    // that nobody stays on an old version.
    const immutable = c.req.path.startsWith('/assets/') && c.res.ok;
    c.header('Cache-Control', immutable ? 'public, max-age=31536000, immutable' : 'no-cache');
  });
  app.use(serveStatic({ root: webRoot }));
  // Client-side routes have no file extension; missing assets must stay a 404.
  app.get('*', async (c, next) => {
    if (/\.[^/]+$/.test(c.req.path)) return c.notFound();
    return serveStatic({ root: webRoot, path: 'index.html' })(c, next);
  });

  app.onError((error, c) => {
    if (error instanceof Problem) {
      if (error.status === 403) {
        logEvent('access.denied', { userId: c.get('user').id, path: c.req.path });
      }
      return c.json({ error: error.message }, error.status);
    }
    if (error instanceof HTTPException && error.status < 500) {
      return c.json({ error: 'Anfrage nicht möglich' }, error.status);
    }
    const errorId = randomUUID();
    logError(errorId, error);
    return c.json({ error: 'Etwas ist schiefgelaufen', errorId }, 500);
  });

  return app;
}
