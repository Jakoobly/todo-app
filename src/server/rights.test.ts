import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { attachmentsSchema } from '../shared/attachments.ts';
import { commentsSchema } from '../shared/comments.ts';
import { createdShareLinkSchema, groupsSchema, listSchema, listsSchema } from '../shared/lists.ts';
import { taskSchema } from '../shared/tasks.ts';
import { createTestApp } from './testing/app.ts';

// Who may do what, for every endpoint. A new endpoint without a line in here lets the test fail.

const roles = ['owner', 'edit', 'view', 'stranger', 'admin'] as const;
type Role = (typeof roles)[number];
type Expected = Record<Role, number>;

/** The administrator manages accounts, but sees no more of the lists than any stranger. */
const by = (owner: number, edit: number, view: number, stranger: number): Expected => ({
  owner,
  edit,
  view,
  stranger,
  admin: stranger,
});
const members = by(200, 200, 200, 404);
const editors = by(200, 200, 403, 404);
const editorsCreate = by(201, 201, 403, 404);
const ownerOnly = by(200, 403, 403, 404);
const personal = by(200, 404, 404, 404);
/** Only returns or changes what belongs to the person who asks. */
const everyone = by(200, 200, 200, 200);
const everyoneCreates = by(201, 201, 201, 201);
const adminOnly = (status = 200): Expected => ({ ...by(403, 403, 403, 403), admin: status });

const photo = readFileSync(new URL('./attachments/fixtures/photo.jpg', import.meta.url));
function picture() {
  const body = new FormData();
  body.append('image', new File([photo], 'a.jpg'));
  body.append('preview', new File([photo], 'b.jpg'));
  return body;
}

async function setup() {
  const app = createTestApp();
  const owner = await app.member('Alex');
  const edit = await app.member('Bea');
  const view = await app.member('Cleo');
  const stranger = await app.member('Dora');
  const admin = await app.admin();
  const people = { owner, edit, view, stranger, admin };

  const send = (role: Role, method: string, path: string, body?: unknown) =>
    app.request(`/api${path}`, { method, cookie: people[role].cookie, body });
  const make = async (method: string, path: string, body?: unknown): Promise<unknown> => {
    const response = await send('owner', method, path, body);
    expect(response.ok, `${method} ${path}`).toBe(true);
    return response.json();
  };
  const newTask = async (title: string) =>
    taskSchema.parse(await make('POST', '/tasks', { listId, title })).id;

  const listId = listsSchema.parse(await make('GET', '/lists'))[0]?.id ?? '';
  await make('POST', `/lists/${listId}/members`, { userId: edit.id, role: 'edit' });
  await make('POST', `/lists/${listId}/members`, { userId: view.id, role: 'view' });
  await make('POST', `/lists/${listId}/sections`, { name: 'Abschnitt' });
  const { url } = createdShareLinkSchema.parse(
    await make('POST', `/lists/${listId}/link`, { role: 'view' }),
  );
  const list = listsSchema.parse(await make('GET', '/lists'))[0];

  const taskId = await newTask('Aufgabe');
  const comments = await make('POST', `/tasks/${taskId}/comments`, { text: 'Hallo' });
  await make('POST', `/tasks/${taskId}/images`, picture());
  const { images } = attachmentsSchema.parse(await make('GET', `/tasks/${taskId}/attachments`));
  const deletedTaskId = await newTask('Gelöscht');
  await make('DELETE', `/tasks/${deletedTaskId}`);
  const deletedList = listSchema.parse(await make('POST', '/lists', { name: 'Alt' }));
  await make('DELETE', `/lists/${deletedList.id}`);
  const groups = groupsSchema.parse(await make('POST', '/groups', { name: 'Gruppe' }));

  return {
    ...app,
    people,
    send,
    ids: {
      listId,
      taskId,
      sectionId: list?.sections[0]?.id ?? '',
      commentId: commentsSchema.parse(comments)[0]?.id ?? '',
      attachmentId: images[0]?.id ?? '',
      deletedTaskId,
      deletedListId: deletedList.id,
      groupId: groups[0]?.id ?? '',
      token: url.split('#')[1] ?? '',
    },
  };
}
type Setup = Awaited<ReturnType<typeof setup>>;

type Line = [endpoint: string, path: string, expected: Expected, body?: unknown];

const linesFor = ({ ids, people }: Setup): Line[] => {
  const list = `/lists/${ids.listId}`;
  const task = `/tasks/${ids.taskId}`;
  const order = { ids: [] };
  const wrongPassword = { currentPassword: 'falsch', newPassword: 'ein ganz anderes Passwort' };
  return [
    ['GET /me', '/me', everyone],
    ['PATCH /me', '/me', everyone, { name: 'Neu' }],
    ['POST /me/password', '/me/password', by(400, 400, 400, 400), wrongPassword],
    ['POST /auth/*', '/auth/sign-out', everyone, {}],
    [
      'POST /auth/two-factor/enable',
      '/auth/two-factor/enable',
      by(400, 400, 400, 400),
      { password: 'falsch' },
    ],
    // Mandatory for the administrator. Everyone else needs their password.
    [
      'POST /auth/two-factor/disable',
      '/auth/two-factor/disable',
      { ...by(400, 400, 400, 400), admin: 403 },
      { password: 'falsch' },
    ],

    ['GET /admin/people', '/admin/people', adminOnly()],
    ['POST /admin/invitations', '/admin/invitations', adminOnly(201), { label: '' }],
    ['DELETE /admin/invitations/:id', '/admin/invitations/unknown', adminOnly(404)],
    [
      'POST /admin/people/:id/reset-link',
      `/admin/people/${people.stranger.id}/reset-link`,
      adminOnly(201),
    ],
    ['DELETE /admin/people/:id', `/admin/people/${people.stranger.id}`, adminOnly()],
    ['GET /admin/backup', '/admin/backup', adminOnly()],
    ['POST /admin/backup', '/admin/backup', adminOnly()],

    ['GET /people', '/people', everyone],
    ['GET /lists', '/lists', everyone],
    ['POST /lists', '/lists', everyoneCreates, { name: 'Neu' }],
    ['POST /lists/order', '/lists/order', members, { ids: [ids.listId] }],
    ['POST /lists/:id/group', `${list}/group`, members, { groupId: null }],
    ['PATCH /lists/:id', list, editors, { name: 'Neu' }],
    ['DELETE /lists/:id', list, ownerOnly],
    ['GET /groups', '/groups', everyone],
    ['POST /groups', '/groups', everyoneCreates, { name: 'Neu' }],
    ['PATCH /groups/:id', `/groups/${ids.groupId}`, personal, { name: 'Neu' }],
    ['DELETE /groups/:id', `/groups/${ids.groupId}`, personal],
    ['POST /lists/:listId/sections', `${list}/sections`, editorsCreate, { name: 'Neu' }],
    [
      'PATCH /lists/:listId/sections/:id',
      `${list}/sections/${ids.sectionId}`,
      editors,
      { name: 'Neu' },
    ],
    ['DELETE /lists/:listId/sections/:id', `${list}/sections/${ids.sectionId}`, editors],

    [
      'POST /lists/:id/members',
      `${list}/members`,
      by(201, 403, 403, 404),
      { userId: people.stranger.id, role: 'edit' },
    ],
    [
      'PATCH /lists/:id/members/:userId',
      `${list}/members/${people.view.id}`,
      ownerOnly,
      { role: 'edit' },
    ],
    // The third one leaves the list, which everybody may do.
    [
      'DELETE /lists/:id/members/:userId',
      `${list}/members/${people.view.id}`,
      by(200, 403, 200, 404),
    ],
    ['GET /lists/:id/link', `${list}/link`, ownerOnly],
    ['POST /lists/:id/link', `${list}/link`, by(201, 403, 403, 404), { role: 'edit' }],
    ['DELETE /lists/:id/link', `${list}/link`, ownerOnly],
    ['POST /share-links/check', '/share-links/check', everyone, { token: ids.token }],
    ['POST /share-links/join', '/share-links/join', everyone, { token: ids.token }],

    ['GET /lists/:id/tasks', `${list}/tasks`, members],
    ['POST /lists/:id/tasks/order', `${list}/tasks/order`, editors, order],
    ['GET /lists/:id/tags', `${list}/tags`, members],
    ['GET /lists/:id/history', `${list}/history`, members],
    ['POST /tasks', '/tasks', editorsCreate, { listId: ids.listId, title: 'Neu' }],
    ['GET /tasks/:id', task, members],
    ['PATCH /tasks/:id', task, editors, { title: 'Neu' }],
    ['DELETE /tasks/:id', task, editors],
    ['GET /tasks/:id/candidates', `${task}/candidates`, editors],
    ['GET /tasks/:id/history', `${task}/history`, members],
    ['GET /tasks/:id/comments', `${task}/comments`, members],
    ['POST /tasks/:id/comments', `${task}/comments`, editorsCreate, { text: 'Neu' }],
    // Written by the owner of the list, and only authors may change their comments.
    ['PATCH /comments/:id', `/comments/${ids.commentId}`, ownerOnly, { text: 'Neu' }],
    ['DELETE /comments/:id', `/comments/${ids.commentId}`, ownerOnly],
    ['GET /tasks/:id/attachments', `${task}/attachments`, members],
    ['POST /tasks/:id/links', `${task}/links`, editorsCreate, { url: 'https://example.org' }],
    ['POST /tasks/:id/images', `${task}/images`, editorsCreate, picture()],
    ['GET /attachments/:id/image', `/attachments/${ids.attachmentId}/image`, members],
    ['GET /attachments/:id/preview', `/attachments/${ids.attachmentId}/preview`, members],
    ['DELETE /attachments/:id', `/attachments/${ids.attachmentId}`, editors],

    ['GET /archive', '/archive', everyone],
    ['GET /trash', '/trash', everyone],
    ['POST /trash/lists/:id/restore', `/trash/lists/${ids.deletedListId}/restore`, personal],
    ['POST /trash/tasks/:id/restore', `/trash/tasks/${ids.deletedTaskId}/restore`, editors],
    ['GET /today', '/today?timeZone=Europe/Berlin', everyone],
    ['GET /today/done', '/today/done?timeZone=Europe/Berlin', everyone],
    ['GET /planned', '/planned?timeZone=Europe/Berlin', everyone],
    ['GET /assigned', '/assigned', everyone],
    ['GET /flagged', '/flagged', everyone],
    ['GET /search', '/search?q=Aufgabe', everyone],
  ];
};

/** These work without a session, see auth.test.ts and people.test.ts. */
const open = new Set([
  'GET /health',
  'POST /auth/sign-in/email',
  'POST /links/check',
  'POST /links/accept',
  'POST /links/reset',
]);

it('gives every role exactly its rights at every endpoint', { timeout: 60_000 }, async () => {
  const app = await setup();
  const lines = linesFor(app);

  const endpoints = app.app.routes
    .filter(({ path, method }) => path.startsWith('/api/') && method !== 'ALL')
    .map(({ path, method }) => `${method} ${path.replace('/api', '')}`)
    .filter((endpoint) => !open.has(endpoint));
  expect(new Set(lines.map(([endpoint]) => endpoint))).toEqual(new Set(endpoints));

  const actual: Record<string, Expected> = {};
  for (const [endpoint, path, expected, body] of lines) {
    const [method = ''] = endpoint.split(' ');
    const found = { ...expected };
    for (const role of roles) {
      // Every request starts from the same state, whatever the one before has changed.
      app.db.$client.exec('BEGIN');
      // oxlint-disable-next-line no-await-in-loop -- they share one database
      found[role] = (await app.send(role, method, path, body)).status;
      app.db.$client.exec('ROLLBACK');
      // oxlint-disable-next-line no-await-in-loop -- files are not part of the transaction
      await app.files.save(app.ids.attachmentId, photo, photo);
    }
    actual[endpoint] = found;
  }
  expect(actual).toEqual(
    Object.fromEntries(lines.map(([endpoint, , rights]) => [endpoint, rights])),
  );
  expect(app.logError).not.toHaveBeenCalled();
});

it('shows strangers and the administrator nothing of a list in any overview', async () => {
  const { send, ids } = await setup();
  const overviews = [
    '/lists',
    '/groups',
    '/archive',
    '/trash',
    '/today?timeZone=Europe/Berlin',
    '/today/done?timeZone=Europe/Berlin',
    '/planned?timeZone=Europe/Berlin',
    '/assigned',
    '/flagged',
    '/search?q=Aufgabe&archive=true',
  ];
  for (const role of ['stranger', 'admin'] as const) {
    for (const path of overviews) {
      // oxlint-disable-next-line no-await-in-loop -- names the overview that fails
      const text = await (await send(role, 'GET', path)).text();
      for (const id of Object.values(ids)) expect(text, `${role} ${path}`).not.toContain(id);
    }
  }
});
