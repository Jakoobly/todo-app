import { readdirSync, readFileSync, utimesSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { attachmentsSchema, maxAttachments, maxImageBytes } from '../../shared/attachments.ts';
import { attachments, tasks } from '../db/schema.ts';
import { emptyOldTrash } from '../tasks/archive.ts';
import { setupPeople, type TestPerson } from '../testing/people.ts';
import { sweepAttachments } from './attachments.ts';
import { attachmentsDirectory } from './files.ts';
import { cleanImage } from './metadata.ts';

const hour = 60 * 60_000;
const day = 24 * hour;

/** Tiny pictures made for these tests, with an invented place, device and comment inside. */
const fixture = (type: 'jpg' | 'png' | 'webp') =>
  readFileSync(new URL(`./fixtures/photo.${type}`, import.meta.url));
const photo = fixture('jpg');

function form(image: Buffer | string = photo, preview: Buffer | string = photo) {
  const body = new FormData();
  body.append('image', new File([image as BlobPart], 'urlaub.jpg', { type: 'image/jpeg' }));
  body.append('preview', new File([preview as BlobPart], 'preview'));
  return body;
}

const read = async (person: TestPerson, taskId: string) =>
  attachmentsSchema.parse(await (await person.send('GET', `/tasks/${taskId}/attachments`)).json());

async function setup() {
  const app = await setupPeople();
  const { id } = await app.alex.add({ title: 'Reise' });
  const folder = attachmentsDirectory(app.db.$client.name);
  return {
    ...app,
    taskId: id,
    folder,
    stored: () => {
      try {
        return readdirSync(folder);
      } catch {
        return [];
      }
    },
    upload: (body: FormData = form(), person = app.alex) =>
      person.send('POST', `/tasks/${id}/images`, body),
    first: async () => (await read(app.alex, id)).images[0]?.id ?? '',
  };
}

describe('pictures', () => {
  it('are delivered without place, device and comments', async () => {
    const { alex, taskId, upload, first, stored } = await setup();
    expect((await upload()).status).toBe(201);
    const id = await first();
    expect(stored().toSorted()).toEqual([id, `${id}.preview`]);

    const response = await alex.send('GET', `/attachments/${id}/image`);
    expect(response.headers.get('content-type')).toBe('image/jpeg');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('cache-control')).toBe('no-store');
    const bytes = Buffer.from(await response.arrayBuffer());
    expect(photo.includes('Beispielkamera')).toBe(true);
    expect(bytes.includes('Beispiel')).toBe(false);
    expect(bytes).toEqual(cleanImage(photo)?.bytes);

    const preview = await alex.send('GET', `/attachments/${id}/preview`);
    expect(Buffer.from(await preview.arrayBuffer()).includes('Beispiel')).toBe(false);
    expect((await alex.tasks())[0]).toMatchObject({ id: taskId, attachmentCount: 1 });
  });

  it('are only for members of the list, also with a known address', async () => {
    const { alex, bea, cleo, request, taskId, upload, first } = await setup();
    await alex.share(bea, 'view');
    await upload();
    const id = await first();
    const paths = [`/attachments/${id}/image`, `/attachments/${id}/preview`];
    for (const path of paths) {
      // oxlint-disable-next-line no-await-in-loop -- few and quick
      const [viewer, stranger, nobody] = await Promise.all([
        bea.send('GET', path),
        cleo.send('GET', path),
        request(`/api${path}`),
      ]);
      expect([viewer.status, stranger.status, nobody.status]).toEqual([200, 404, 401]);
    }
    expect((await cleo.send('GET', `/tasks/${taskId}/attachments`)).status).toBe(404);
    expect((await upload(form(), cleo)).status).toBe(404);
    expect((await upload(form(), bea)).status).toBe(403);
    expect((await cleo.send('DELETE', `/attachments/${id}`)).status).toBe(404);
    expect((await bea.send('DELETE', `/attachments/${id}`)).status).toBe(403);

    // Being in the trash or losing the right ends the access at once.
    await alex.send('DELETE', `/lists/${alex.listId}/members/${bea.id}`);
    expect((await bea.send('GET', paths[0] ?? '')).status).toBe(404);
    await alex.send('DELETE', `/tasks/${taskId}`);
    expect((await alex.send('GET', paths[0] ?? '')).status).toBe(404);
  });

  it.each([
    ['SVG', '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'],
    ['HTML', '<!doctype html><script>alert(1)</script>'],
    ['GIF', 'GIF89a'],
    ['HEIC', '\0\0\0\u0018ftypheic\0\0\0\0mif1heic'],
    ['a cut file', photo.subarray(0, 300)],
    ['a mere beginning', Buffer.from([0xff, 0xd8, 0xff, 0xd9])],
    ['nothing', ''],
  ])('refuse %s, whatever the name says', async (_, content) => {
    const { upload, stored, db } = await setup();
    expect((await upload(form(content))).status).toBe(415);
    expect((await upload(form(photo, content))).status).toBe(415);
    expect(stored()).toEqual([]);
    expect(db.select().from(attachments).all()).toEqual([]);
  });

  it('refuse more than 10 MB', async () => {
    const { upload, alex, taskId, stored } = await setup();
    const answer = await upload(form(Buffer.concat([photo, Buffer.alloc(maxImageBytes)])));
    expect(answer.status).toBe(413);
    expect(await answer.json()).toEqual({ error: 'Das Bild ist größer als 10 MB' });
    const huge = await upload(form(Buffer.alloc(maxImageBytes + 1024 * 1024)));
    expect(huge.status).toBe(413);
    expect(await huge.json()).toEqual({ error: 'Das Bild ist größer als 10 MB' });
    expect(stored()).toEqual([]);
    // Every other address still only takes small requests.
    const notes = { notes: 'x'.repeat(70 * 1024) };
    expect((await alex.send('PATCH', `/tasks/${taskId}`, notes)).status).toBe(413);
    const link = { url: 'https://example.org', title: 'x'.repeat(70 * 1024) };
    expect((await alex.send('POST', `/tasks/${taskId}/links`, link)).status).toBe(413);
  });

  it('are limited per task and over time', async () => {
    const { db, taskId, upload, stored } = await setup();
    const rows = Array.from({ length: maxAttachments }, () => ({
      taskId,
      kind: 'link' as const,
      url: 'https://example.org',
    }));
    db.insert(attachments).values(rows).run();
    expect((await upload()).status).toBe(409);
    expect(stored()).toEqual([]);
    // Parallel requests finish in any order, so the one over the limit follows alone.
    const answers = await Promise.all(Array.from({ length: 99 }, () => upload()));
    expect(answers.every(({ status }) => status === 409)).toBe(true);
    expect((await upload()).status).toBe(429);
  });

  it('leave no files behind', async () => {
    const { db, files, alex, taskId, upload, first, stored, folder } = await setup();
    await upload();
    await alex.send('DELETE', `/attachments/${await first()}`);
    expect(stored()).toEqual([]);

    await upload();
    await alex.send('DELETE', `/tasks/${taskId}`);
    sweepAttachments({ db, files }, Date.now() + 2 * hour);
    // The trash can still give the task back.
    expect(stored()).toHaveLength(2);
    emptyOldTrash(db, new Date(Date.now() + 31 * day));
    expect(db.select().from(tasks).all()).toEqual([]);
    // A very new file may belong to an upload that is not finished.
    sweepAttachments({ db, files });
    expect(stored()).toHaveLength(2);
    const past = new Date(Date.now() - 2 * hour);
    for (const name of stored()) utimesSync(join(folder, name), past, past);
    sweepAttachments({ db, files });
    expect(stored()).toEqual([]);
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
    await alex.send('POST', `/tasks/${next?.id}/images`, form());
    await alex.change(id, { status: 'open' });
    // In the trash instead of gone, because somebody already added something.
    expect((await alex.send('POST', `/trash/tasks/${next?.id}/restore`)).status).toBe(200);
    expect((await read(alex, next?.id ?? '')).images).toHaveLength(1);
  });
});

describe('cleaning', () => {
  it.each(['jpg', 'png', 'webp'] as const)('removes everything but the picture from %s', (type) => {
    const before = fixture(type);
    expect(before.includes('Beispielort')).toBe(true);
    const after = cleanImage(before);
    expect(after?.bytes.includes('Beispiel')).toBe(false);
    expect(after?.bytes.length).toBeLessThan(before.length);
    // Cleaning again changes nothing, so the result is a complete picture itself.
    expect(cleanImage(after?.bytes ?? Buffer.alloc(0))).toEqual(after);
  });

  it('keeps which way is up', () => {
    const bytes = cleanImage(photo)?.bytes ?? Buffer.alloc(0);
    const exif = bytes.indexOf('Exif');
    expect(bytes.subarray(exif + 16, exif + 26)).toEqual(
      Buffer.from([0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6]),
    );
  });

  it('survives any damage', () => {
    for (const type of ['jpg', 'png', 'webp'] as const) {
      const original = fixture(type);
      for (let index = 0; index < original.length; index += 1) {
        const damaged = Buffer.from(original);
        damaged[index] = 0xff;
        expect(() => cleanImage(damaged)).not.toThrow();
        expect(() => cleanImage(original.subarray(0, index))).not.toThrow();
      }
    }
  });
});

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
    // A link has no picture.
    expect((await alex.send('GET', `/attachments/${links[0]?.id}/image`)).status).toBe(404);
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
});
