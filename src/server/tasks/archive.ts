import { and, desc, eq, getTableColumns, isNotNull, lte } from 'drizzle-orm';
import type { z } from 'zod';
import type { archiveSchema, Trash } from '../../shared/tasks.ts';
import type { Database } from '../db/database.ts';
import { lists, tasks } from '../db/schema.ts';
import { accessibleTo, ownedBy } from '../lists/lists.ts';
import { keptUntil } from '../retention.ts';
import { selectTasks, toTask } from './tasks.ts';

const pageSize = 100;

export function listArchive(
  db: Database,
  userId: string,
  offset: number,
): z.infer<typeof archiveSchema> {
  const rows = selectTasks(db, userId, eq(tasks.status, 'done'))
    .orderBy(desc(tasks.completedAt), desc(tasks.id))
    .limit(pageSize + 1)
    .offset(offset)
    .all();
  return { tasks: rows.slice(0, pageSize).map(toTask), hasMore: rows.length > pageSize };
}

const inTrash = (userId: string) => and(ownedBy(userId), isNotNull(lists.deletedAt));

/** A deleted list stands for all its tasks. Tasks appear only if they were deleted on their own. */
export function listTrash(db: Database, userId: string): Trash {
  const deletedLists = db
    .select()
    .from(lists)
    .where(inTrash(userId))
    .orderBy(desc(lists.deletedAt))
    .all();
  const deletedTasks = db
    .select(getTableColumns(tasks))
    .from(tasks)
    .innerJoin(lists, eq(tasks.listId, lists.id))
    .where(and(accessibleTo(userId), isNotNull(tasks.deletedAt)))
    .orderBy(desc(tasks.deletedAt))
    .all();
  return {
    lists: deletedLists.flatMap(({ id, name, deletedAt }) =>
      deletedAt ? [{ id, name, deletedAt: deletedAt.toISOString() }] : [],
    ),
    tasks: deletedTasks.flatMap((row) =>
      row.deletedAt ? [{ ...toTask(row), deletedAt: row.deletedAt.toISOString() }] : [],
    ),
  };
}

export const restoreList = (db: Database, userId: string, listId: string): boolean =>
  db
    .update(lists)
    .set({ deletedAt: null })
    .where(and(eq(lists.id, listId), inTrash(userId)))
    .run().changes > 0;

/** Only the mark is removed, so the task comes back exactly as it was. */
export function restoreTask(db: Database, userId: string, taskId: string): boolean {
  if (!listTrash(db, userId).tasks.some(({ id }) => id === taskId)) return false;
  db.update(tasks).set({ deletedAt: null }).where(eq(tasks.id, taskId)).run();
  return true;
}

/** Deletes for good what has been in the trash for 30 days. */
export function emptyOldTrash(db: Database, now = new Date()) {
  const limit = keptUntil(now);
  db.transaction((tx) => {
    tx.delete(tasks).where(lte(tasks.deletedAt, limit)).run();
    tx.delete(lists).where(lte(lists.deletedAt, limit)).run();
  });
}
