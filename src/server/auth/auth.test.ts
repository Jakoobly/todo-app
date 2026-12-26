import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { meSchema, secondFactorRequired } from '../../shared/account.ts';
import { accounts, sessions, users } from '../db/schema.ts';
import { cookieOf, createTestApp, password } from '../testing/app.ts';
import { createAccount } from './accounts.ts';
import { hashPassword, verifyPassword } from './password.ts';

const newPassword = 'ein ganz anderes Passwort';

describe('sign-in', () => {
  it('lets a person in and out again', async () => {
    const { request, member } = createTestApp();
    const { id, email, cookie } = await member('Alex');

    const me = await request('/api/me', { cookie });
    expect(meSchema.parse(await me.json())).toEqual({
      id,
      email,
      name: 'Alex',
      role: 'member',
      twoFactorEnabled: false,
    });

    expect((await request('/api/auth/sign-out', { method: 'POST', cookie, body: {} })).ok).toBe(
      true,
    );
    // The old cookie must be worthless, not only deleted in the browser.
    expect((await request('/api/me', { cookie })).status).toBe(401);
  });

  it('gives the same answer for a wrong password and an unknown address', async () => {
    const { signIn, member } = createTestApp();
    const { email } = await member('Alex');
    const wrong = await signIn(email, 'falsches Passwort 123');
    const unknown = await signIn('niemand@example.org');
    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(await wrong.text()).toBe(await unknown.text());
  });

  it('blocks an address after ten failures, even with the right password', async () => {
    const { signIn, member } = createTestApp();
    const { email } = await member('Alex');
    const other = await member('Bea');
    for (let index = 0; index < 10; index += 1) {
      // oxlint-disable-next-line no-await-in-loop -- the order matters here
      expect((await signIn(email, `falsches Passwort ${index}`)).status).toBe(401);
    }
    expect((await signIn(email.toUpperCase())).status).toBe(429);
    expect((await signIn(other.email)).status).toBe(200);
  });

  it('counts attempts that arrive at the same time', async () => {
    const { signIn, member } = createTestApp();
    const { email } = await member('Alex');
    const answers = await Promise.all(
      Array.from({ length: 15 }, (_, index) => signIn(email, `falsches Passwort ${index}`)),
    );
    expect(answers.filter(({ status }) => status === 401)).toHaveLength(10);
    expect(answers.filter(({ status }) => status === 429)).toHaveLength(5);
  });

  it('only takes JSON', async () => {
    const { app, member } = createTestApp();
    const { email } = await member('Alex');
    const signInWith = (contentType: string, body: string) =>
      app.request('http://localhost:3000/api/auth/sign-in/email', {
        method: 'POST',
        headers: { origin: 'http://localhost:3000', 'content-type': contentType },
        body,
      });
    const form = new URLSearchParams({ email, password }).toString();
    const json = JSON.stringify({ email, password });
    expect((await signInWith('application/x-www-form-urlencoded', form)).status).toBe(415);
    expect((await signInWith('application/json; charset=utf-8', json)).status).toBe(200);
  });

  it('uses protected, lasting cookies', async () => {
    const { signIn, member } = createTestApp();
    const { email } = await member('Alex');
    const [cookie = ''] = (await signIn(email)).headers.getSetCookie();
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Max-Age=2592000');
  });

  it('renews the cookie of somebody who keeps using the app', async () => {
    const { db, member, request } = createTestApp();
    const { cookie } = await member('Alex');
    expect((await request('/api/me', { cookie })).headers.getSetCookie()).toEqual([]);

    const twoDays = 2 * 24 * 60 * 60_000;
    const [session] = db.select().from(sessions).all();
    const expiresAt = new Date((session?.expiresAt.getTime() ?? 0) - twoDays);
    db.update(sessions).set({ expiresAt }).run();
    const signOut = { method: 'POST', cookie, body: {} };
    const [renewed = ''] = (await request('/api/me', { cookie })).headers.getSetCookie();
    expect(renewed).toContain('Max-Age=2592000');
    expect(renewed.split(';')[0]).toBe(cookie);

    // Signing out must win, even if the session was due for renewal.
    db.update(sessions).set({ expiresAt }).run();
    const cookies = (await request('/api/auth/sign-out', signOut)).headers.getSetCookie();
    expect(cookies.some((value) => value.includes('Max-Age=2592000'))).toBe(false);
  });

  it('stores neither the network address nor the browser', async () => {
    const { db, member } = createTestApp();
    await member('Alex');
    expect(db.select().from(sessions).all()).toMatchObject([{ ipAddress: null, userAgent: null }]);
  });
});

describe('protection of the API', () => {
  it('answers every endpoint except health and sign-in with 401 for strangers', async () => {
    const { app, request } = createTestApp();
    const open = [
      '/api/health',
      '/api/auth/sign-in/email',
      '/api/auth/two-factor/verify-totp',
      '/api/auth/two-factor/verify-backup-code',
      '/api/links/check',
      '/api/links/accept',
      '/api/links/reset',
    ];
    const endpoints = app.routes
      .filter(({ path, method }) => path.startsWith('/api/') && method !== 'ALL')
      .map(({ path, method }) => ({ path: path.replace(/\*$/, 'anything'), method }))
      .filter(({ path }) => !open.includes(path));
    expect(endpoints.length).toBeGreaterThan(3);

    for (const { path, method } of [...endpoints, { path: '/api/unknown', method: 'GET' }]) {
      // oxlint-disable-next-line no-await-in-loop -- names the endpoint that fails
      expect((await request(path, { method })).status, `${method} ${path}`).toBe(401);
    }
    for (const path of open.slice(2, 4)) {
      // oxlint-disable-next-line no-await-in-loop -- names the endpoint that fails
      const response = await request(path, { method: 'POST', body: { code: '123456' } });
      expect(response.status, path).toBe(401);
    }
  });

  it('creates no account through the sign-up of the library', async () => {
    const { db, request, member } = createTestApp();
    const body = { name: 'Eve', email: 'eve@example.org', password };
    const path = '/api/auth/sign-up/email';
    expect((await request(path, { method: 'POST', body })).status).toBe(401);
    const { cookie } = await member('Alex');
    expect((await request(path, { method: 'POST', body, cookie })).status).toBe(404);
    expect(db.select().from(users).all()).toHaveLength(1);
  });

  it('refuses sign-up inside the library as well', async () => {
    const { auth, db } = createTestApp();
    await expect(
      auth.api.signUpEmail({ body: { name: 'Eve', email: 'eve@example.org', password } }),
    ).rejects.toThrow();
    expect(db.select().from(users).all()).toEqual([]);
  });

  it('rejects changes that another website triggers', async () => {
    const { app, member } = createTestApp();
    const { cookie } = await member('Alex');
    const response = await app.request('http://localhost:3000/api/me', {
      method: 'PATCH',
      headers: { cookie, origin: 'https://evil.example', 'content-type': 'text/plain' },
      body: '{"name":"Gehackt"}',
    });
    expect(response.status).toBe(403);
  });
});

describe('own account', () => {
  it('changes the name and nothing else', async () => {
    const { db, request, member } = createTestApp();
    const { id, cookie } = await member('Alex');
    const response = await request('/api/me', {
      method: 'PATCH',
      cookie,
      body: { name: '  Alexa ', role: 'admin', email: 'x@example.org' },
    });
    expect(await response.json()).toMatchObject({ name: 'Alexa', role: 'member' });
    expect(db.select().from(users).where(eq(users.id, id)).get()).toMatchObject({
      name: 'Alexa',
      role: 'member',
      email: 'alex@example.org',
    });
    const empty = await request('/api/me', { method: 'PATCH', cookie, body: { name: ' ' } });
    expect(empty.status).toBe(400);
  });

  it('changes the password and ends all other sessions', async () => {
    const { request, signIn, member } = createTestApp();
    const { email, cookie } = await member('Alex');
    const otherDevice = cookieOf(await signIn(email));
    const change = (currentPassword: string, next: string) =>
      request('/api/me/password', {
        method: 'POST',
        cookie,
        body: { currentPassword, newPassword: next },
      });

    expect((await change('falsches Passwort', newPassword)).status).toBe(400);
    expect((await change(password, 'zu kurz')).status).toBe(400);
    const changed = await change(password, newPassword);
    expect(changed.status).toBe(200);

    expect((await request('/api/me', { cookie: otherDevice })).status).toBe(401);
    expect((await request('/api/me', { cookie: cookieOf(changed) })).status).toBe(200);
    expect((await signIn(email)).status).toBe(401);
    expect((await signIn(email, newPassword)).status).toBe(200);
  });
});

describe('second factor', () => {
  it('shares the limit for wrong passwords with the change of the password', async () => {
    const { request, member } = createTestApp();
    const { cookie } = await member('Alex');
    const paths = ['/api/auth/two-factor/enable', '/api/auth/two-factor/disable'];
    const attempts = Array.from({ length: 10 }, (_, index) => paths[index % 2] ?? '');
    const send = (path: string, secret: string) =>
      request(path, { method: 'POST', cookie, body: { password: secret } });
    for (const path of attempts) {
      // oxlint-disable-next-line no-await-in-loop -- the order matters here
      expect((await send(path, 'falsches Passwort 123')).status).toBe(400);
    }
    for (const path of paths) {
      // oxlint-disable-next-line no-await-in-loop -- names the endpoint that fails
      expect((await send(path, password)).status, path).toBe(429);
    }
    const body = { currentPassword: password, newPassword };
    expect((await request('/api/me/password', { method: 'POST', cookie, body })).status).toBe(429);
  });

  it('locks the administrator out of everything until it is set up', async () => {
    const { db, request, signIn, enableTwoFactor } = createTestApp();
    const email = 'admin@example.org';
    await createAccount(db, { name: 'Admin', email, password, role: 'admin' });
    const cookie = cookieOf(await signIn(email));

    expect((await request('/api/me', { cookie })).status).toBe(200);
    const denied = await request('/api/me/password', { method: 'POST', cookie, body: {} });
    expect(denied.status).toBe(403);
    expect(await denied.json()).toMatchObject({ code: secondFactorRequired });

    const { totp } = await enableTwoFactor(cookie);
    const verified = await request('/api/auth/two-factor/verify-totp', {
      method: 'POST',
      cookie,
      body: { code: await totp() },
    });
    const allowed = await request('/api/unknown', { cookie: cookieOf(verified) });
    expect(allowed.status).toBe(404);
  });

  it('asks for the code after the password and accepts each backup code once', async () => {
    const { request, signIn, admin } = createTestApp();
    const { email, backupCodes } = await admin();

    const passwordOnly = await signIn(email);
    expect(await passwordOnly.json()).toMatchObject({ twoFactorRedirect: true });
    const pending = cookieOf(passwordOnly);
    expect((await request('/api/me', { cookie: pending })).status).toBe(401);

    const verify = async (code: string | undefined) =>
      request('/api/auth/two-factor/verify-backup-code', {
        method: 'POST',
        cookie: cookieOf(await signIn(email)),
        body: { code },
      });
    const accepted = await verify(backupCodes[0]);
    expect(accepted.status).toBe(200);
    expect((await request('/api/me', { cookie: cookieOf(accepted) })).status).toBe(200);
    expect((await verify(backupCodes[0])).status).toBe(401);
  });

  it('cannot be switched off by the administrator', async () => {
    const { request, admin } = createTestApp();
    const { cookie } = await admin();
    const response = await request('/api/auth/two-factor/disable', {
      method: 'POST',
      cookie,
      body: { password },
    });
    expect(response.status).toBe(403);
  });
});

describe('accounts', () => {
  it('allows only one administrator', async () => {
    const { db } = createTestApp();
    const input = { name: 'Admin', password, role: 'admin' } as const;
    await createAccount(db, { ...input, email: 'a@example.org' });
    await expect(createAccount(db, { ...input, email: 'b@example.org' })).rejects.toThrow(
      'There already is',
    );
    expect(db.select().from(users).all()).toHaveLength(1);
  });

  it('stores passwords as Argon2id with an own salt', async () => {
    const { db, member } = createTestApp();
    await member('Alex');
    await member('Bea');
    const hashes = db
      .select()
      .from(accounts)
      .all()
      .map((account) => account.password ?? '');
    expect(hashes[0]).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(hashes[0]).not.toBe(hashes[1]);
  });

  it('verifies only the right password and rejects damaged hashes', async () => {
    const hash = await hashPassword(password);
    expect(await verifyPassword(hash, password)).toBe(true);
    expect(await verifyPassword(hash, `${password} `)).toBe(false);
    expect(await verifyPassword('damaged', password)).toBe(false);
  });
});

it('never logs addresses, passwords or codes', async () => {
  const { logEvent, signIn, admin } = createTestApp();
  const { email } = await admin();
  await signIn(email, 'falsches Passwort 123');
  const log = JSON.stringify(logEvent.mock.calls);
  expect(log).toContain('sign-in.failed');
  expect(log).not.toMatch(/example\.org|Passwort|password"/);
});
