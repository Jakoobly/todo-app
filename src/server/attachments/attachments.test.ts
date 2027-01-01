import { describe, expect, it } from 'vitest';
import { attachmentsSchema, maxAttachments } from '../../shared/attachments.ts';
import { attachments } from '../db/schema.ts';
import { setupPeople, type TestPerson } from '../testing/people.ts';

const read = async (person: TestPerson, taskId: string) =>
  attachmentsSchema.parse(await (await person.send('GET', `/tasks/${taskId}/attachments`)).json());

async function setup() {
  const app = await setupPeople();
  const { id } = await app.alex.add({ title: 'Reise' });
  return { ...app, taskId: id };
}

describe('links', () => {
  it('have an address and maybe a title', async () => {
    const { alex, bea, cleo, taskId } = await setup();
    await alex.share(bea, 'view');
    const path = `/tasks/${taskId}/links`;
    const link = { url: 'https://example.org/hotel', title: 'Hotel' };
    expect((await alex.send('POST', path, link)).status).toBe(201);
    expect((await alex.send('POST', path, { url: 'http://192.0.2.7:8080/' })).status).toBe(201);
    const { links } = await read(bea, taskId);
    expect(links).toMatchObject([link, { url: 'http://192.0.2.7:8080/', title: '' }]);
    expect((await bea.send('POST', path, link)).status).toBe(403);
    expect((await cleo.send('POST', path, link)).status).toBe(404);
    await alex.send('DELETE', `/attachments/${links[0]?.id}`);
    expect((await read(alex, taskId)).links).toHaveLength(1);
  });

  it.each(['javascript:alert(1)', 'data:text/html,x', 'ftp://example.org', 'example.org', ''])(
    'refuse the address "%s"',
    async (url) => {
      const { alex, taskId } = await setup();
      expect((await alex.send('POST', `/tasks/${taskId}/links`, { url })).status).toBe(400);
    },
  );

  it('are added only once when they are sent again', async () => {
    const { alex, cleo, taskId } = await setup();
    const path = `/tasks/${taskId}/links`;
    const link = { id: '3f0c9d3e-6d0f-4a52-9b7e-0d5a1c2b3e4f', url: 'https://example.org' };
    expect((await alex.send('POST', path, link)).status).toBe(201);
    expect((await alex.send('POST', path, link)).status).toBe(201);
    expect((await read(alex, taskId)).links).toHaveLength(1);
    const other = await cleo.add({ title: 'Meins' });
    expect((await cleo.send('POST', `/tasks/${other.id}/links`, link)).status).toBe(404);
    expect((await cleo.send('POST', path, link)).status).toBe(404);
  });

  it('only take small requests, like everything else', async () => {
    const { alex, taskId } = await setup();
    const link = { url: 'https://example.org', title: 'x'.repeat(70 * 1024) };
    expect((await alex.send('POST', `/tasks/${taskId}/links`, link)).status).toBe(413);
  });

  it('are limited per task', async () => {
    const { db, alex, taskId } = await setup();
    const url = 'https://example.org';
    const rows = Array.from({ length: maxAttachments }, () => ({
      taskId,
      kind: 'link' as const,
      url,
    }));
    db.insert(attachments).values(rows).run();
    expect((await alex.send('POST', `/tasks/${taskId}/links`, { url })).status).toBe(409);
  });

  it('keep an edited follower of a series', async () => {
    const { alex } = await setup();
    const { id } = await alex.add({
      title: 'Blumen',
      due: { date: '2026-07-01', time: null, timeZone: 'Europe/Berlin', end: null },
      repeat: { unit: 'day', every: 1, weekdays: [], from: 'due', until: null, times: null },
    });
    await alex.change(id, { status: 'done' });
    const next = (await alex.tasks()).find(({ title }) => title === 'Blumen');
    await alex.send('POST', `/tasks/${next?.id}/links`, { url: 'https://example.org' });
    await alex.change(id, { status: 'open' });
    // In the trash instead of gone, because somebody already added something.
    expect((await alex.send('POST', `/trash/tasks/${next?.id}/restore`)).status).toBe(200);
    expect((await read(alex, next?.id ?? '')).links).toHaveLength(1);
  });
});
