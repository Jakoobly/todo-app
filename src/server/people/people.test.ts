import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createdLinkSchema, peopleSchema } from '../../shared/people.ts';
import { links, lists, users } from '../db/schema.ts';
import { cookieOf, createTestApp, password } from '../testing/app.ts';
import { deleteOldLinks, deleteRemovedPeople } from './people.ts';

const day = 24 * 60 * 60_000;
const newPassword = 'ein ganz anderes Passwort';

async function setup() {
  const app = createTestApp();
  const admin = await app.admin();
  const post = (path: string, body: unknown, cookie?: string) =>
    app.request(path, { method: 'POST', body, ...(cookie ? { cookie } : {}) });
  const createToken = async (path: string, body: unknown = {}) => {
    const response = await post(path, body, admin.cookie);
    expect(response.status).toBe(201);
    return new URL(createdLinkSchema.parse(await response.json()).url).hash.slice(1);
  };
  const invite = (label = '') => createToken('/api/admin/invitations', { label });
  const accept = (token: string, email = 'cleo@example.org') =>
    post('/api/links/accept', { token, name: 'Cleo', email, password });
  const people = async () =>
    peopleSchema.parse(
      await (await app.request('/api/admin/people', { cookie: admin.cookie })).json(),
    );
  return { ...app, admin, post, createToken, invite, accept, people };
}

const errorOf = async (response: Response) => ((await response.json()) as { error: string }).error;

afterEach(() => vi.useRealTimers());

describe('invitations', () => {
  it('turn into an account that is signed in at once', async () => {
    const { request, invite, accept, people } = await setup();
    const token = await invite('Für Cleo');
    expect((await people()).invitations).toMatchObject([{ label: 'Für Cleo' }]);

    const accepted = await accept(token);
    expect(accepted.status).toBe(200);
    const me = await request('/api/me', { cookie: cookieOf(accepted) });
    expect(await me.json()).toMatchObject({ name: 'Cleo', role: 'member' });
    expect((await people()).invitations).toEqual([]);
  });

  it('work once, for seven days and until they are revoked', async () => {
    const { admin, db, request, invite, accept, people } = await setup();
    const used = await invite();
    await accept(used);
    const second = await accept(used, 'dana@example.org');
    expect(second.status).toBe(410);
    expect(await errorOf(second)).toContain('schon benutzt');

    const revoked = await invite();
    const { id = '' } = (await people()).invitations[0] ?? {};
    const revoke = () =>
      request(`/api/admin/invitations/${id}`, { method: 'DELETE', cookie: admin.cookie });
    expect((await revoke()).status).toBe(200);
    expect((await revoke()).status).toBe(404);
    expect(await errorOf(await accept(revoked, 'dana@example.org'))).toContain('zurückgezogen');

    const expired = await invite();
    vi.useFakeTimers({ now: Date.now() + 7 * day, toFake: ['Date'] });
    expect(await errorOf(await accept(expired, 'dana@example.org'))).toContain('abgelaufen');

    expect(await errorOf(await accept('a'.repeat(43), 'dana@example.org'))).toContain('ungültig');
    expect(db.select().from(users).all()).toHaveLength(2);
  });

  it('are forgotten 30 days after they expired', async () => {
    const { db, invite } = await setup();
    await invite('Für Cleo');
    expect(deleteOldLinks(db, new Date(Date.now() + 36 * day))).toBe(0);
    expect(deleteOldLinks(db, new Date(Date.now() + 38 * day))).toBe(1);
  });

  it('stay usable when the address is already taken', async () => {
    const { admin, invite, accept } = await setup();
    const token = await invite();
    expect((await accept(token, admin.email.toUpperCase())).status).toBe(409);
    expect((await accept(token)).status).toBe(200);
  });

  it('cannot make anyone an administrator and are stored only as a hash', async () => {
    const { db, invite, post } = await setup();
    const token = await invite();
    expect(JSON.stringify(db.select().from(links).all())).not.toContain(token);
    const body = { token, name: 'Eve', email: 'eve@example.org', password, role: 'admin' };
    await post('/api/links/accept', body);
    expect(db.select().from(users).where(eq(users.name, 'Eve')).get()?.role).toBe('member');
  });
});

describe('password reset', () => {
  it('sets a new password once and signs out every device', async () => {
    const { request, signIn, member, createToken, post } = await setup();
    const alex = await member('Alex');
    const path = `/api/admin/people/${alex.id}/reset-link`;
    const outdated = await createToken(path);
    const token = await createToken(path);

    const check = await post('/api/links/check', { token });
    expect(await check.json()).toEqual({ kind: 'password-reset', name: 'Alex' });
    const reset = (value: string) =>
      post('/api/links/reset', { token: value, password: newPassword });
    expect((await reset(outdated)).status).toBe(410);
    expect((await reset(token)).status).toBe(200);
    expect((await reset(token)).status).toBe(410);

    expect((await request('/api/me', { cookie: alex.cookie })).status).toBe(401);
    expect((await signIn(alex.email)).status).toBe(401);
    expect((await signIn(alex.email, newPassword)).status).toBe(200);
  });

  it('expires after 24 hours and does not open the invitation', async () => {
    const { member, createToken, post, accept, invite } = await setup();
    const alex = await member('Alex');
    const token = await createToken(`/api/admin/people/${alex.id}/reset-link`);
    expect((await accept(token)).status).toBe(410);
    const invitation = await invite();
    const wrong = await post('/api/links/reset', { token: invitation, password: newPassword });
    expect(wrong.status).toBe(410);

    vi.useFakeTimers({ now: Date.now() + day, toFake: ['Date'] });
    const late = await post('/api/links/reset', { token, password: newPassword });
    expect(await errorOf(late)).toContain('abgelaufen');
  });
});

describe('removal', () => {
  it('ends all sessions at once and deletes the data after 30 days', async () => {
    const { admin, db, request, signIn, member, people } = await setup();
    const alex = await member('Alex');
    const listsOfAlex = () => db.select().from(lists).where(eq(lists.ownerId, alex.id)).all();
    db.insert(lists).values({ ownerId: alex.id, name: 'Privat' }).run();

    const path = `/api/admin/people/${alex.id}`;
    const remove = () => request(path, { method: 'DELETE', cookie: admin.cookie });
    expect((await remove()).status).toBe(200);
    expect((await remove()).status).toBe(404);
    expect((await request('/api/me', { cookie: alex.cookie })).status).toBe(401);
    expect((await signIn(alex.email)).status).toBe(401);
    expect((await people()).people.map(({ name }) => name)).toEqual(['Admin']);

    expect(deleteRemovedPeople(db, new Date(Date.now() + 29 * day))).toBe(0);
    expect(listsOfAlex()).toHaveLength(2);
    expect(deleteRemovedPeople(db, new Date(Date.now() + 30 * day + 1000))).toBe(1);
    expect(listsOfAlex()).toEqual([]);
    expect(db.select().from(users).all()).toHaveLength(1);
  });

  it('frees the address for a new invitation', async () => {
    const { admin, request, member, invite, accept } = await setup();
    const alex = await member('Alex');
    await request(`/api/admin/people/${alex.id}`, { method: 'DELETE', cookie: admin.cookie });
    expect((await accept(await invite(), alex.email)).status).toBe(200);
  });

  it('is not possible for the administrator', async () => {
    const { admin, request } = await setup();
    const path = `/api/admin/people/${admin.id}`;
    const response = await request(path, { method: 'DELETE', cookie: admin.cookie });
    expect(response.status).toBe(400);
  });
});

it('tells the administrator that backups are off', async () => {
  const { admin, request } = await setup();
  const response = await request('/api/admin/backup', { cookie: admin.cookie });
  expect(await response.json()).toEqual({ state: 'off', lastBackupAt: null });
});

it('keeps members out of every administration endpoint', async () => {
  const { app, db, request, member } = await setup();
  const alex = await member('Alex');
  const endpoints = app.routes.filter(
    ({ path, method }) => path.startsWith('/api/admin/') && method !== 'ALL',
  );
  expect(endpoints.length).toBeGreaterThanOrEqual(5);
  for (const { path, method } of endpoints) {
    // oxlint-disable-next-line no-await-in-loop -- names the endpoint that fails
    const response = await request(path.replace(':id', alex.id), { method, cookie: alex.cookie });
    expect(response.status, `${method} ${path}`).toBe(403);
  }
  expect(db.select().from(users).all()).toHaveLength(2);
});
