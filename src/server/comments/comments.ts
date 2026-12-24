import { asc, count, eq } from 'drizzle-orm';
import type { Comment } from '../../shared/comments.ts';
import type { Database, Transaction } from '../db/database.ts';
import { comments, users } from '../db/schema.ts';
import { Problem } from '../problem.ts';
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

export function addComment(db: Database, userId: string, taskId: string, text: string): Comment[] {
  return db.transaction((tx) => {
    requireTask(tx, userId, taskId, 'edit');
    const existing = tx
      .select({ total: count() })
      .from(comments)
      .where(eq(comments.taskId, taskId))
      .get();
    if (existing && existing.total >= commentsPerTask) {
      throw new Problem(409, `Mehr als ${commentsPerTask} Kommentare gehen nicht`);
    }
    tx.insert(comments).values({ taskId, authorId: userId, text }).run();
    return listComments(tx, userId, taskId);
  });
}

/** Only the author may touch a comment, and only while they can still edit the list. */
function requireOwn(tx: Transaction, userId: string, commentId: string) {
  const comment = tx.select().from(comments).where(eq(comments.id, commentId)).get();
  if (!comment) throw new Problem(404, 'Diesen Kommentar gibt es nicht mehr');
  requireTask(tx, userId, comment.taskId, 'edit');
  if (comment.authorId !== userId) {
    throw new Problem(403, 'Du kannst nur eigene Kommentare ändern');
  }
  return comment;
}

export function editComment(db: Database, userId: string, commentId: string, text: string) {
  return db.transaction((tx) => {
    const { taskId, text: before } = requireOwn(tx, userId, commentId);
    if (text !== before) {
      tx.update(comments)
        .set({ text, editedAt: new Date() })
        .where(eq(comments.id, commentId))
        .run();
    }
    return listComments(tx, userId, taskId);
  });
}

export function deleteComment(db: Database, userId: string, commentId: string) {
  return db.transaction((tx) => {
    const { taskId } = requireOwn(tx, userId, commentId);
    tx.delete(comments).where(eq(comments.id, commentId)).run();
    return listComments(tx, userId, taskId);
  });
}
