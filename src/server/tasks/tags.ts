import { and, asc, eq, inArray, notExists, sql } from 'drizzle-orm';
import { tagKey } from '../../shared/tasks.ts';
import type { Database, Transaction } from '../db/database.ts';
import { tags, tasks, taskTags } from '../db/schema.ts';
import { requireRole } from '../lists/lists.ts';

type Connection = Database | Transaction;

/** What the list already uses, as suggestions. */
export function listTags(db: Database, userId: string, listId: string): string[] {
  requireRole(db, userId, listId, 'view');
  return db
    .select({ name: tags.name })
    .from(tags)
    .where(eq(tags.listId, listId))
    .orderBy(asc(tags.key))
    .all()
    .map(({ name }) => name);
}

export const tagsOf = (db: Connection, taskId: string): string[] =>
  db
    .select({ name: tags.name })
    .from(taskTags)
    .innerJoin(tags, eq(tags.id, taskTags.tagId))
    .where(eq(taskTags.taskId, taskId))
    .all()
    .map(({ name }) => name);

export const dropUnusedTags = (tx: Transaction) =>
  tx
    .delete(tags)
    .where(notExists(tx.select().from(taskTags).where(eq(taskTags.tagId, tags.id))))
    .run();

type Target = { id: string; listId: string };

/** Replaces the tags of a task. A tag that the list already has keeps its spelling. */
export function setTags(tx: Transaction, { id: taskId, listId }: Target, names: string[]) {
  tx.delete(taskTags).where(eq(taskTags.taskId, taskId)).run();
  if (names.length > 0) {
    tx.insert(tags)
      .values(names.map((name) => ({ listId, name, key: tagKey(name) })))
      .onConflictDoNothing()
      .run();
    const chosen = tx
      .select({ taskId: sql<string>`${taskId}`.as('task_id'), tagId: tags.id })
      .from(tags)
      .where(and(eq(tags.listId, listId), inArray(tags.key, names.map(tagKey))))
      .all();
    tx.insert(taskTags).values(chosen).run();
  }
  dropUnusedTags(tx);
}

/** After a move: replaces the tags of the old list by those of the new one. */
export function moveTags(tx: Transaction) {
  const moved = tx
    .selectDistinct({ id: tasks.id, listId: tasks.listId })
    .from(taskTags)
    .innerJoin(tasks, eq(tasks.id, taskTags.taskId))
    .innerJoin(tags, eq(tags.id, taskTags.tagId))
    .where(sql`${tags.listId} <> ${tasks.listId}`)
    .all();
  for (const task of moved) setTags(tx, task, tagsOf(tx, task.id));
}
