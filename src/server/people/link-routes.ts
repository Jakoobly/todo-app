import { and, eq } from 'drizzle-orm';
import { type Context, Hono } from 'hono';
import {
  acceptInvitationSchema,
  checkLinkSchema,
  resetPasswordSchema,
} from '../../shared/people.ts';
import { EmailTakenError, insertAccount } from '../auth/accounts.ts';
import type { Auth } from '../auth/auth.ts';
import { hashPassword } from '../auth/password.ts';
import { createRateLimiter } from '../auth/rate-limit.ts';
import type { AppEnv, LogEvent } from '../auth/routes.ts';
import type { Database } from '../db/database.ts';
import { accounts, sessions } from '../db/schema.ts';
import { Problem } from '../problem.ts';
import { findUsableLink, redeemLink } from './links.ts';
import { findPerson } from './people.ts';
import { translate } from '../i18n/translate.ts';

type Options = { auth: Auth; db: Database; logEvent: LogEvent };

export function createLinkRoutes({ auth, db, logEvent }: Options) {
  const app = new Hono<AppEnv>();
  // Tokens cannot be guessed; this only keeps strangers from causing load.
  const attempts = createRateLimiter({ max: 60, windowMs: 60_000 });

  app.use('/links/*', async (c, next) => {
    if (attempts.isBlocked('all')) return c.json({ error: translate(c, 'tooManyAttempts') }, 429);
    attempts.record('all');
    return next();
  });

  app.post('/links/check', async (c) => {
    const input = checkLinkSchema.safeParse(await c.req.json().catch(() => null));
    return answer(c, () => {
      const link = findUsableLink(db, input.success ? input.data.token : '');
      const name = link.userId ? (findPerson(db, link.userId)?.name ?? null) : null;
      return { kind: link.kind, name };
    });
  });

  app.post('/links/accept', async (c) => {
    const input = acceptInvitationSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: translate(c, 'fieldsInvalid') }, 400);
    const { token, name, email, password } = input.data;

    return answer(c, async () => {
      // Checked before the costly hash, and again inside the transaction.
      findUsableLink(db, token);
      const passwordHash = await hashPassword(password);
      const listName = translate(c, 'firstList');
      const userId = db.transaction((tx) => {
        redeemLink(tx, token, 'invitation');
        return insertAccount(tx, { name, email, role: 'member', passwordHash, listName });
      });
      logEvent('invitation.accepted', { userId });

      const signIn = await auth.api.signInEmail({
        body: { email, password },
        headers: c.req.raw.headers,
        asResponse: true,
      });
      for (const cookie of signIn.headers.getSetCookie()) {
        c.header('Set-Cookie', cookie, { append: true });
      }
      return { ok: true };
    });
  });

  app.post('/links/reset', async (c) => {
    const input = resetPasswordSchema.safeParse(await c.req.json().catch(() => null));
    if (!input.success) return c.json({ error: translate(c, 'passwordLength') }, 400);
    const { token, password } = input.data;

    return answer(c, async () => {
      findUsableLink(db, token);
      const passwordHash = await hashPassword(password);
      const userId = db.transaction((tx) => {
        const link = redeemLink(tx, token, 'password-reset');
        if (!link.userId) throw new Problem(410, 'linkInvalid');
        tx.update(accounts)
          .set({ password: passwordHash })
          .where(and(eq(accounts.userId, link.userId), eq(accounts.providerId, 'credential')))
          .run();
        tx.delete(sessions).where(eq(sessions.userId, link.userId)).run();
        return link.userId;
      });
      logEvent('password.reset', { userId });
      return { ok: true };
    });
  });

  return app;
}

/** A taken address is an expected problem here; everything else is passed on. */
async function answer(c: Context<AppEnv>, action: () => object | Promise<object>) {
  try {
    return c.json(await action());
  } catch (error) {
    if (error instanceof EmailTakenError) throw new Problem(409, 'emailTaken');
    throw error;
  }
}
