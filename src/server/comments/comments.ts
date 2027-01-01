import { asc, count, eq } from 'drizzle-orm';
import type { z } from 'zod';
import type { Comment, newCommentSchema } from '../../shared/comments.ts';
import type { Database, Transaction } from '../db/database.ts';
import { comments, users } from '../db/schema.ts';
import { record } from '../history/history.ts';
import { Problem } from '../problem.ts';
import { touch } from '../tasks/goals.ts';
import { requireTask } from '../tasks/tasks.ts';

type Connection = Database | Transaction;

const commentsPerTask = 500;

const selectComments = (db: Connection) =>
  db
    .select({ comment: comments, authorName: users.name })
    .from(comments)
    .leftJoin(users, eq(users.id, comments.authorId));

type Found = ReturnType<ReturnType<typeof selectComments>['all']>[number];

const toComment = ({ comment, authorName }: Found): Comment => ({
  id: comment.id,
  text: comment.text,
  author:
    comment.authorId && authorName !== null ? { id: comment.authorId, name: authorName } : null,
  createdAt: comment.createdAt.toISOString(),
  edited: comment.editedAt !== null,
});

export function listComments(db: Connection, userId: string, taskId: string): Comment[] {
  requireTask(db, userId, taskId, 'view');
  return selectComments(db)
    .where(eq(comments.taskId, taskId))
    .orderBy(asc(comments.createdAt), asc(comments.id))
    .all()
    .map(toComment);
}

export function addComment(
  db: Database,
  userId: string,
  taskId: string,
  { id, text }: z.output<typeof newCommentSchema>,
): Comment[] {
  return db.transaction((tx) => {
    const task = requireTask(tx, userId, taskId, 'edit');
    const earlier = id && tx.select().from(comments).where(eq(comments.id, id)).get();
    if (earlier) {
      // Sent again, because the first answer never arrived. Anything else of this id is unknown.
      if (earlier.taskId === taskId && earlier.authorId === userId) {
        return listComments(tx, userId, taskId);
      }
      throw new Problem(404, 'commentGone');
    }
    const existing = tx
      .select({ total: count() })
      .from(comments)
      .where(eq(comments.taskId, taskId))
      .get();
    if (existing && existing.total >= commentsPerTask) {
      throw new Problem(409, 'tooManyComments', { max: commentsPerTask });
    }
    touch(tx, taskId);
    tx.insert(comments).values({ id, taskId, authorId: userId, text }).run();
    record(tx, { kind: 'comment.added', listId: task.listId, actorId: userId, task });
    return listComments(tx, userId, taskId);
  });
}

/** Only the author may touch a comment, and only while they can still edit the list. */
function requireOwn(tx: Transaction, userId: string, commentId: string) {
  const comment = tx.select().from(comments).where(eq(comments.id, commentId)).get();
  if (!comment) throw new Problem(404, 'commentGone');
  const task = requireTask(tx, userId, comment.taskId, 'edit');
  if (comment.authorId !== userId) {
    throw new Problem(403, 'ownCommentsOnly');
  }
  return { task, before: comment.text };
}

export function editComment(db: Database, userId: string, commentId: string, text: string) {
  return db.transaction((tx) => {
    const { task, before } = requireOwn(tx, userId, commentId);
    if (text !== before) {
      tx.update(comments)
        .set({ text, editedAt: new Date() })
        .where(eq(comments.id, commentId))
        .run();
      record(tx, { kind: 'comment.edited', listId: task.listId, actorId: userId, task });
    }
    return listComments(tx, userId, task.id);
  });
}

export function deleteComment(db: Database, userId: string, commentId: string) {
  return db.transaction((tx) => {
    const { task } = requireOwn(tx, userId, commentId);
    tx.delete(comments).where(eq(comments.id, commentId)).run();
    record(tx, { kind: 'comment.deleted', listId: task.listId, actorId: userId, task });
    return listComments(tx, userId, task.id);
  });
}
