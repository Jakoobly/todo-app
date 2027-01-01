import { asc, eq } from 'drizzle-orm';
import type { z } from 'zod';
import { type Attachments, maxAttachments, type newLinkSchema } from '../../shared/attachments.ts';
import type { ListRole } from '../../shared/lists.ts';
import type { Database, Transaction } from '../db/database.ts';
import { attachments } from '../db/schema.ts';
import { record } from '../history/history.ts';
import { Problem } from '../problem.ts';
import { touch } from '../tasks/goals.ts';
import { requireTask } from '../tasks/tasks.ts';

type Connection = Database | Transaction;

const linksOf = (db: Connection, taskId: string) =>
  db
    .select()
    .from(attachments)
    .where(eq(attachments.taskId, taskId))
    .orderBy(asc(attachments.createdAt), asc(attachments.id))
    .all();

export function listAttachments(db: Database, userId: string, taskId: string): Attachments {
  requireTask(db, userId, taskId, 'view');
  return {
    links: linksOf(db, taskId).flatMap(({ id, url, title }) => (url ? [{ id, url, title }] : [])),
  };
}

/** Unknown attachments and those of strangers look alike. */
function requireAttachment(db: Connection, userId: string, id: string, needed: ListRole) {
  const attachment = db.select().from(attachments).where(eq(attachments.id, id)).get();
  const gone = new Problem(404, 'attachmentGone');
  if (!attachment) throw gone;
  try {
    return { attachment, task: requireTask(db, userId, attachment.taskId, needed) };
  } catch (error) {
    throw error instanceof Problem && error.status === 404 ? gone : error;
  }
}

/** Whether the person may add something. */
function requireSpace(db: Connection, userId: string, taskId: string) {
  const task = requireTask(db, userId, taskId, 'edit');
  if (linksOf(db, taskId).length >= maxAttachments) {
    throw new Problem(409, 'tooManyAttachments', { max: maxAttachments });
  }
  return task;
}

const nameOf = ({ url, title }: { url: string | null; title: string }) =>
  title || (url ? new URL(url).hostname : '');

export function addLink(
  db: Database,
  userId: string,
  taskId: string,
  { id, url, title }: z.output<typeof newLinkSchema>,
) {
  db.transaction((tx) => {
    requireTask(tx, userId, taskId, 'edit');
    const earlier = id && tx.select().from(attachments).where(eq(attachments.id, id)).get();
    if (earlier) {
      // Sent again, because the first answer never arrived. Anything else of this id is unknown.
      if (earlier.taskId === taskId) return;
      throw new Problem(404, 'attachmentGone');
    }
    const task = requireSpace(tx, userId, taskId);
    tx.insert(attachments).values({ id, taskId, kind: 'link', url, title }).run();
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

/** For good, there is no trash for links. */
export function removeAttachment(db: Database, userId: string, id: string) {
  db.transaction((tx) => {
    const { attachment, task } = requireAttachment(tx, userId, id, 'edit');
    tx.delete(attachments).where(eq(attachments.id, id)).run();
    record(tx, {
      kind: 'url.removed',
      listId: task.listId,
      actorId: userId,
      task,
      changes: [{ field: 'name', from: nameOf(attachment), to: '' }],
    });
  });
}
