import { describe, expect, it } from 'vitest';
import { createTestApp } from '../testing/app.ts';
import { differences } from '../../shared/testing/texts.ts';
import { de } from './de.ts';
import { en } from './en.ts';

describe('language of the server', () => {
  it('has the same texts and values in every language', () => {
    expect(differences(de, en)).toEqual([]);
  });

  it.each([
    [undefined, 'Bitte melde dich an'],
    ['de', 'Bitte melde dich an'],
    ['en', 'Please sign in'],
    ['fr', 'Bitte melde dich an'],
    ['__proto__, constructor;q=0.5, *', 'Bitte melde dich an'],
  ])('answers a request in %s', async (language, error) => {
    const { request } = createTestApp();
    const response = await request('/api/me', language ? { language } : {});
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error });
  });

  it('puts titles into the text exactly as they were typed', async () => {
    const { request, member } = createTestApp();
    const { cookie } = await member('Mia');
    const send = (path: string, body: unknown, method = 'POST') =>
      request(path, { method, cookie, body, language: 'en' });
    const [list] = (await (await request('/api/lists', { cookie })).json()) as { id: string }[];
    const add = async (title: string) =>
      (await (await send('/api/tasks', { listId: list?.id, title })).json()) as { id: string };
    const first = await add('$t(notFound) {{after}} <b>');
    const second = await add('Second');
    await send(`/api/tasks/${second.id}`, { after: [first.id] }, 'PATCH');

    const response = await send(`/api/tasks/${second.id}`, { status: 'done' }, 'PATCH');
    expect(await response.json()).toEqual({
      error: '“Second” has to wait for “$t(notFound) {{after}} <b>”',
    });
  });
});
