import { describe, expect, it } from 'vitest';
import { commentsSchema } from '../../shared/comments.ts';
import { users } from '../db/schema.ts';
import { deleteRemovedPeople, removePerson } from '../people/people.ts';
import { setupPeople, type TestPerson } from '../testing/people.ts';

async function setup() {
  const app = await setupPeople();
  await app.alex.share(app.bea, 'edit');
  const { id } = await app.alex.add({ title: 'Kuchen' });
  const path = `/tasks/${id}/comments`;
  return {
    ...app,
    taskId: id,
    path,
    write: async (person: TestPerson, text: string) => {
      const response = await person.send('POST', path, { text });
      expect(response.status).toBe(201);
      return commentsSchema.parse(await response.json()).at(-1)?.id ?? '';
    },
    read: async (person: TestPerson) =>
      commentsSchema.parse(await (await person.send('GET', path)).json()),
  };
}

describe('comments', () => {
  it('form a conversation with name, time and number', async () => {
    const { alex, bea, write, read } = await setup();
    await write(alex, '  Schoko oder Zitrone? ');
    await write(bea, 'Schoko!');
    expect(await read(bea)).toMatchObject([
      { text: 'Schoko oder Zitrone?', author: { name: 'Alex' }, edited: false },
      { text: 'Schoko!', author: { name: 'Bea' } },
    ]);
    expect(await alex.tasks()).toMatchObject([{ commentCount: 2 }]);
  });

  it('are added only once when they are sent again', async () => {
    const { alex, bea, path, read } = await setup();
    const comment = { id: '3f0c9d3e-6d0f-4a52-9b7e-0d5a1c2b3e4f', text: 'Schoko' };
    expect((await alex.send('POST', path, comment)).status).toBe(201);
    expect((await alex.send('POST', path, comment)).status).toBe(201);
    expect(await read(alex)).toHaveLength(1);
    // An id of somebody else or of another task is unknown.
    expect((await bea.send('POST', path, comment)).status).toBe(404);
    const other = await alex.add({ title: 'Kaffee' });
    expect((await alex.send('POST', `/tasks/${other.id}/comments`, comment)).status).toBe(404);
    expect((await alex.send('POST', path, { ...comment, id: '../x' })).status).toBe(400);
  });

  it('can be edited and deleted by their author only', async () => {
    const { alex, bea, write, read } = await setup();
    const id = await write(alex, 'Schokko');
    expect((await bea.send('PATCH', `/comments/${id}`, { text: 'Gekapert' })).status).toBe(403);
    expect((await bea.send('DELETE', `/comments/${id}`)).status).toBe(403);
    expect(await read(alex)).toMatchObject([{ text: 'Schokko', edited: false }]);

    await alex.send('PATCH', `/comments/${id}`, { text: 'Schoko' });
    expect(await read(alex)).toMatchObject([{ text: 'Schoko', edited: true }]);
    await alex.send('DELETE', `/comments/${id}`);
    expect(await read(alex)).toEqual([]);
    expect((await alex.send('DELETE', `/comments/${id}`)).status).toBe(404);
  });

  it('can be read, but not written, with a right to view', async () => {
    const { alex, bea, path, write, read } = await setup();
    const id = await write(bea, 'Mein Text');
    await alex.send('PATCH', `/lists/${alex.listId}/members/${bea.id}`, { role: 'view' });
    expect(await read(bea)).toHaveLength(1);
    expect((await bea.send('POST', path, { text: 'Noch einer' })).status).toBe(403);
    expect((await bea.send('PATCH', `/comments/${id}`, { text: 'Anders' })).status).toBe(403);
    expect((await bea.send('DELETE', `/comments/${id}`)).status).toBe(403);
  });

  it('stay out of reach for everyone else', async () => {
    const { alex, cleo, path, write, read } = await setup();
    const id = await write(alex, 'Geheim');
    const attempts = [
      cleo.send('GET', path),
      cleo.send('POST', path, { text: 'x' }),
      cleo.send('PATCH', `/comments/${id}`, { text: 'x' }),
      cleo.send('DELETE', `/comments/${id}`),
    ];
    const statuses = (await Promise.all(attempts)).map(({ status }) => status);
    expect(statuses).toEqual([404, 404, 404, 404]);
    expect(await read(alex)).toHaveLength(1);
  });

  it('return code exactly as it was written, as data and not as a page', async () => {
    const { alex, path, write, read } = await setup();
    const code = '<img src=x onerror=alert(1)> & "Zitat"';
    await write(alex, code);
    expect((await read(alex))[0]?.text).toBe(code);
    const response = await alex.send('GET', path);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  });

  it('keep their text without a name after the account is deleted', async () => {
    const { alex, bea, db, write, read } = await setup();
    await write(bea, 'Bis bald');
    removePerson(db, bea.id);
    expect((await read(alex))[0]?.author).toEqual({ id: bea.id, name: 'Bea' });
    deleteRemovedPeople(db, new Date(Date.now() + 31 * 24 * 60 * 60_000));
    expect(db.select().from(users).all()).toHaveLength(2);
    expect(await read(alex)).toMatchObject([{ text: 'Bis bald', author: null }]);
  });

  it.each([{}, { text: '  ' }, { text: 'x'.repeat(2001) }, { text: 5 }])(
    'reject the input %j',
    async (body) => {
      const { alex, path } = await setup();
      expect((await alex.send('POST', path, body)).status).toBe(400);
    },
  );
});
