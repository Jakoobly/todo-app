import { randomUUID } from 'node:crypto';
import { mkdirSync, readdirSync, utimesSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { attachmentsSchema, maxAttachments } from '../../shared/attachments.ts';
import { attachments } from '../db/schema.ts';
import { emptyOldTrash } from '../tasks/archive.ts';
import { setupPeople, type TestPerson } from '../testing/people.ts';
import { attachmentsDirectory, sweepAttachments } from './files.ts';

const hour = 60 * 60_000;
const day = 24 * hour;

const read = async (person: TestPerson, taskId: string) =>
  attachmentsSchema.parse(await (await person.send('GET', `/tasks/${taskId}/attachments`)).json());

async function setup() {
  const app = await setupPeople();
  const { id } = await app.alex.add({ title: 'Reise' });
  return { ...app, taskId: id };
}

async function withPicture() {
  const app = await setup();
  const id = randomUUID();
  const folder = attachmentsDirectory(app.db.$client.name);
  app.db
    .insert(attachments)
    .values({ id, taskId: app.taskId, kind: 'image', type: 'image/jpeg' })
    .run();
  mkdirSync(folder);
  const past = new Date(Date.now() - 2 * hour);
  for (const name of [id, `${id}.preview`]) {
    writeFileSync(join(folder, name), 'Bild');
    utimesSync(join(folder, name), past, past);
  }
  return { ...app, id, folder };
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

describe('pictures from before', () => {
  it('are neither shown nor counted, and nobody can add new ones', async () => {
    const { alex, taskId, id } = await withPicture();
    expect(await read(alex, taskId)).toEqual({ links: [] });
    expect((await alex.tasks())[0]).toMatchObject({ id: taskId, attachmentCount: 0 });
    const answers = await Promise.all([
      alex.send('GET', `/attachments/${id}/image`),
      alex.send('GET', `/attachments/${id}/preview`),
      alex.send('DELETE', `/attachments/${id}`),
      alex.send('POST', `/tasks/${taskId}/images`, {}),
    ]);
    expect(answers.map(({ status }) => status)).toEqual([404, 404, 404, 404]);
  });

  it('stay until their task is deleted for good', async () => {
    const { db, alex, taskId, folder } = await withPicture();
    await alex.send('DELETE', `/tasks/${taskId}`);
    sweepAttachments(db, folder);
    expect(readdirSync(folder)).toHaveLength(2);
    emptyOldTrash(db, new Date(Date.now() + 31 * day));
    sweepAttachments(db, folder);
    expect(readdirSync(folder)).toEqual([]);
  });
});
