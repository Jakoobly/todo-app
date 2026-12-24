import { randomUUID } from 'node:crypto';
import { asc, eq } from 'drizzle-orm';
import type { z } from 'zod';
import {
  type Attachments,
  maxAttachments,
  maxImageBytes,
  maxPreviewBytes,
  type newLinkSchema,
} from '../../shared/attachments.ts';
import type { ListRole } from '../../shared/lists.ts';
import type { Database, Transaction } from '../db/database.ts';
import { attachments } from '../db/schema.ts';
import { record } from '../history/history.ts';
import { Problem } from '../problem.ts';
import { touch } from '../tasks/goals.ts';
import { requireTask } from '../tasks/tasks.ts';
import type { AttachmentFiles } from './files.ts';
import { cleanImage } from './metadata.ts';

type Connection = Database | Transaction;

const attachmentsOf = (db: Connection, taskId: string) =>
  db
    .select()
    .from(attachments)
    .where(eq(attachments.taskId, taskId))
    .orderBy(asc(attachments.createdAt), asc(attachments.id))
    .all();

export function listAttachments(db: Database, userId: string, taskId: string): Attachments {
  requireTask(db, userId, taskId, 'view');
  const all = attachmentsOf(db, taskId);
  return {
    images: all.filter(({ kind }) => kind === 'image').map(({ id }) => ({ id })),
    links: all.flatMap(({ id, url, title }) => (url ? [{ id, url, title }] : [])),
  };
}

/** Unknown attachments and those of strangers look alike. */
function requireAttachment(db: Connection, userId: string, id: string, needed: ListRole) {
  const attachment = db.select().from(attachments).where(eq(attachments.id, id)).get();
  const gone = new Problem(404, 'Diesen Anhang gibt es nicht mehr');
  if (!attachment) throw gone;
  try {
    return { attachment, task: requireTask(db, userId, attachment.taskId, needed) };
  } catch (error) {
    throw error instanceof Problem && error.status === 404 ? gone : error;
  }
}

/** Whether the person may add something. Asked before a file is written and again right after. */
function requireSpace(db: Connection, userId: string, taskId: string) {
  const task = requireTask(db, userId, taskId, 'edit');
  if (attachmentsOf(db, taskId).length >= maxAttachments) {
    throw new Problem(409, `Mehr als ${maxAttachments} Anhänge gehen an einer Aufgabe nicht`);
  }
  return task;
}

const nameOf = ({ url, title }: { url: string | null; title: string }) =>
  title || (url ? new URL(url).hostname : '');

export function addLink(
  db: Database,
  userId: string,
  taskId: string,
  { url, title }: z.output<typeof newLinkSchema>,
) {
  db.transaction((tx) => {
    const task = requireSpace(tx, userId, taskId);
    tx.insert(attachments).values({ taskId, kind: 'link', url, title }).run();
    touch(tx, taskId);
    record(tx, {
      kind: 'url.added',
      listId: task.listId,
      actorId: userId,
      task,
      changes: [{ field: 'name', from: '', to: nameOf({ url, title }) }],
    });
  });
}

type Store = { db: Database; files: AttachmentFiles };
type Upload = { image: File; preview: File };

export async function addImage(
  { db, files }: Store,
  userId: string,
  taskId: string,
  upload: Upload,
) {
  requireSpace(db, userId, taskId);
  if (upload.image.size > maxImageBytes) {
    throw new Problem(413, 'Das Bild ist größer als 10 MB');
  }
  if (upload.preview.size > maxPreviewBytes) throw new Problem(413, 'Die Vorschau ist zu groß');
  const [image, preview] = (
    await Promise.all([upload.image.arrayBuffer(), upload.preview.arrayBuffer()])
  ).map((bytes) => cleanImage(Buffer.from(bytes)));
  if (!image || preview?.type !== 'image/jpeg') {
    throw new Problem(
      415,
      'Das ist kein Bild im Format JPEG, PNG oder WebP, oder es ist beschädigt',
    );
  }

  const id = randomUUID();
  await files.save(id, image.bytes, preview.bytes);
  try {
    db.transaction((tx) => {
      const task = requireSpace(tx, userId, taskId);
      tx.insert(attachments).values({ id, taskId, kind: 'image', type: image.type }).run();
      touch(tx, taskId);
      record(tx, { kind: 'image.added', listId: task.listId, actorId: userId, task });
    });
  } catch (error) {
    await files.remove(id);
    throw error;
  }
}

export async function readImage(
  { db, files }: Store,
  userId: string,
  id: string,
  kind: 'image' | 'preview',
) {
  const { attachment } = requireAttachment(db, userId, id, 'view');
  if (!attachment.type) throw new Problem(404, 'Diesen Anhang gibt es nicht mehr');
  return {
    bytes: await files.read(id, kind),
    type: kind === 'preview' ? 'image/jpeg' : attachment.type,
  };
}

/** For good, there is no trash for attachments. */
export async function removeAttachment({ db, files }: Store, userId: string, id: string) {
  db.transaction((tx) => {
    const { attachment, task } = requireAttachment(tx, userId, id, 'edit');
    tx.delete(attachments).where(eq(attachments.id, id)).run();
    const isLink = attachment.kind === 'link';
    record(tx, {
      kind: isLink ? 'url.removed' : 'image.removed',
      listId: task.listId,
      actorId: userId,
      task,
      changes: isLink ? [{ field: 'name', from: nameOf(attachment), to: '' }] : [],
    });
  });
  await files.remove(id);
}

/** Cleans up after tasks, lists and people that were deleted for good. */
export function sweepAttachments({ db, files }: Store, now?: number) {
  const known = db.select({ id: attachments.id }).from(attachments).all();
  files.sweep(new Set(known.map(({ id }) => id)), now);
}
