import { type Context, Hono, type MiddlewareHandler } from 'hono';
import {
  changePasswordSchema,
  type Me,
  renameSchema,
  secondFactorRequired,
} from '../../shared/account.ts';
import { eq } from 'drizzle-orm';
import type { Database } from '../db/database.ts';
import { users } from '../db/schema.ts';
import type { Auth, SessionUser } from './auth.ts';
import { createRateLimiter } from './rate-limit.ts';
import { translate } from '../i18n/translate.ts';

export type AppEnv = { Variables: { user: SessionUser } };

/** Writes security events. Must never receive passwords, codes, tokens or e-mail addresses. */
export type LogEvent = (event: string, details?: { userId?: string; path?: string }) => void;

// Better Auth offers many more endpoints. Only these exist for the outside.
const publicAuthPaths = new Set([
  '/api/auth/sign-in/email',
  '/api/auth/two-factor/verify-totp',
  '/api/auth/two-factor/verify-backup-code',
]);
/** The secret in the link takes the place of a session. */
const publicLinkPaths = new Set(['/api/links/check', '/api/links/accept', '/api/links/reset']);
const memberAuthPaths = new Set(['/api/auth/sign-out']);

/** What an administrator can reach before the second factor is set up. */
const enrolmentPaths = new Set(['/api/me', '/api/auth/sign-out', '/api/auth/two-factor/enable']);

const isPublic = (path: string) =>
  path === '/api/health' || publicAuthPaths.has(path) || publicLinkPaths.has(path);

/**
 * Finds the signed-in person for every API request. Everything that is not explicitly public needs
 * a session, so a new endpoint is protected without any further step.
 */
export function requireUser(auth: Auth, logEvent: LogEvent): MiddlewareHandler<AppEnv> {
  return async (c, next) => {
    const { path } = c.req;
    if (isPublic(path)) return next();

    const { headers, response: session } = await auth.api.getSession({
      headers: c.req.raw.headers,
      returnHeaders: true,
    });
    if (!session) return c.json({ error: translate(c, 'signInFirst') }, 401);

    const { user } = session;
    if (user.role === 'admin' && !user.twoFactorEnabled && !enrolmentPaths.has(path)) {
      logEvent('access.denied', { userId: user.id, path });
      return c.json({ error: translate(c, 'secondFactorFirst'), code: secondFactorRequired }, 403);
    }
    c.set('user', user);
    await next();
    // Once a day the session is extended. The browser has to learn that as well, or it would forget
    // the cookie 30 days after the sign-in. Cookies of the answer itself count more, such as those
    // of signing out.
    if (c.res.headers.getSetCookie().length > 0) return undefined;
    for (const cookie of headers.getSetCookie()) c.header('Set-Cookie', cookie, { append: true });
    return undefined;
  };
}

const isJson = (contentType = '') => /^application\/json\s*(;|$)/i.test(contentType);

const tooManyAttempts = (c: Context) => c.json({ error: translate(c, 'wait15Minutes') }, 429);

/** Every place that asks a signed-in person for the password shares one limit. */
const passwordKey = (userId: string) => `password:${userId}`;

type RouteOptions = { auth: Auth; db: Database; logEvent: LogEvent };

export function createAccountRoutes({ auth, db, logEvent }: RouteOptions) {
  const app = new Hono<AppEnv>();
  // Per address, because the sender's IP can be forged or shared behind the tunnel.
  const failures = createRateLimiter({ max: 10, windowMs: 15 * 60_000 });

  /** Runs an attempt with a password, or returns undefined after too many failures. */
  async function attempt(key: string, run: () => Promise<Response>) {
    if (failures.isBlocked(key)) return undefined;
    // Counted before the answer is known, so that attempts at the same time count as well.
    failures.record(key);
    const response = await run();
    if (response.ok) failures.reset(key);
    return response;
  }

  app.post('/auth/sign-in/email', async (c) => {
    // The library also reads forms, but the address is only counted for JSON.
    if (!isJson(c.req.header('content-type'))) {
      return c.json({ error: translate(c, 'requestRefused') }, 415);
    }
    const body: unknown = await c.req.raw
      .clone()
      .json()
      .catch(() => null);
    const email =
      body && typeof body === 'object' && 'email' in body && typeof body.email === 'string'
        ? body.email.trim().toLowerCase().slice(0, 254)
        : '';
    const response = await attempt(email, () => auth.handler(c.req.raw));
    if (!response) {
      logEvent('sign-in.blocked');
      return tooManyAttempts(c);
    }
    logEvent(response.ok ? 'sign-in.password-accepted' : 'sign-in.failed');
    return response;
  });

  app.post('/auth/two-factor/disable', async (c) => {
    const user = c.get('user');
    if (user.role === 'admin') {
      logEvent('access.denied', { userId: user.id, path: c.req.path });
      return c.json({ error: translate(c, 'secondFactorRequired') }, 403);
    }
    const response = await attempt(passwordKey(user.id), () => auth.handler(c.req.raw));
    if (!response) return tooManyAttempts(c);
    logEvent(`two-factor.disable.${response.ok ? 'ok' : 'failed'}`, { userId: user.id });
    return response;
  });

  app.post('/auth/two-factor/enable', async (c) => {
    const userId = c.get('user').id;
    const response = await attempt(passwordKey(userId), () => auth.handler(c.req.raw));
    if (!response) return tooManyAttempts(c);
    logEvent(`two-factor.enable.${response.ok ? 'ok' : 'failed'}`, { userId });
    return response;
  });

  app.post('/auth/*', async (c) => {
    if (!publicAuthPaths.has(c.req.path) && !memberAuthPaths.has(c.req.path)) {
      return c.json({ error: translate(c, 'notFound') }, 404);
    }
    const response = await auth.handler(c.req.raw);
    logEvent(`${c.req.path.replace('/api/auth/', '')}.${response.ok ? 'ok' : 'failed'}`);
    return response;
  });

  app.get('/me', (c) => c.json(toMe(c.get('user'))));

  app.patch('/me', async (c) => {
    const input = renameSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: translate(c, 'nameMissing') }, 400);
    const user = c.get('user');
    db.update(users).set({ name: input.data.name }).where(eq(users.id, user.id)).run();
    return c.json(toMe({ ...user, name: input.data.name }));
  });

  app.post('/me/password', async (c) => {
    const input = changePasswordSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: translate(c, 'newPasswordLength') }, 400);
    const userId = c.get('user').id;
    const response = await attempt(passwordKey(userId), () =>
      auth.api.changePassword({
        headers: c.req.raw.headers,
        // Whoever knew the old password must not stay signed in elsewhere.
        body: { ...input.data, revokeOtherSessions: true },
        asResponse: true,
      }),
    );
    if (!response) return tooManyAttempts(c);
    if (!response.ok) {
      logEvent('password.change-failed', { userId });
      return c.json({ error: translate(c, 'currentPasswordWrong') }, 400);
    }
    logEvent('password.changed', { userId });
    for (const cookie of response.headers.getSetCookie()) {
      c.header('Set-Cookie', cookie, { append: true });
    }
    return c.json({ ok: true });
  });

  return app;
}

const toMe = ({ id, name, email, role, twoFactorEnabled }: SessionUser): Me => ({
  id,
  name,
  email,
  role: role === 'admin' ? 'admin' : 'member',
  twoFactorEnabled: Boolean(twoFactorEnabled),
});
