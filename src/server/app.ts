import { randomUUID } from 'node:crypto';
import { serveStatic } from '@hono/node-server/serve-static';
import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { secureHeaders } from 'hono/secure-headers';
import type { Health } from '../shared/health.ts';

type AppOptions = {
  /** Directory of the built web client. */
  webRoot: string;
  logError: (errorId: string, error: Error) => void;
  /** Only set while the push test of ticket S1-06 is running. */
  pushProbe?: Hono | undefined;
};

export function createApp({ webRoot, logError, pushProbe }: AppOptions): Hono {
  const app = new Hono();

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

  app.get('/api/health', (c) => c.json({ status: 'ok' } satisfies Health));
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
    if (error instanceof HTTPException && error.status < 500) {
      return c.json({ error: 'Anfrage nicht möglich' }, error.status);
    }
    const errorId = randomUUID();
    logError(errorId, error);
    return c.json({ error: 'Etwas ist schiefgelaufen', errorId }, 500);
  });

  return app;
}
