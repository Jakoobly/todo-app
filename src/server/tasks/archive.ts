import { and, desc, eq, getTableColumns, isNotNull, isNull, lte, ne, sql } from 'drizzle-orm';
import type { TaskPage, Trash } from '../../shared/tasks.ts';
import type { Database } from '../db/database.ts';
import { lists, tasks } from '../db/schema.ts';
import { record } from '../history/history.ts';
import { accessibleTo, ownedBy, requireRole, roleOf } from '../lists/lists.ts';
import { Problem } from '../problem.ts';
import { keptUntil } from '../retention.ts';
import { ancestorsOf, descendantsOf, markDeleted, reopen } from './goals.ts';
import { dropUnusedTags } from './tags.ts';
import { goalsNeverRepeat, selectTasks, taskColumns, toTask } from './tasks.ts';

const pageSize = 100;

/** Done tasks, the latest first. Subtasks are found through their goal. */
export function listArchive(db: Database, userId: string, offset: number): TaskPage {
  const rows = selectTasks(db, userId, and(eq(tasks.status, 'done'), isNull(tasks.parentId)))
    .orderBy(desc(tasks.completedAt), desc(tasks.id))
    .limit(pageSize + 1)
    .offset(offset)
    .all();
  return { tasks: rows.slice(0, pageSize).map(toTask), hasMore: rows.length > pageSize };
}

/** A deleted goal stands for everything below it. */
const goalIsThere = sql`(select p.deleted_at from tasks p where p.id = tasks.parent_id) is null`;

const inTrash = (userId: string) => and(ownedBy(userId), isNotNull(lists.deletedAt));

const gone = 'Das liegt nicht mehr im Papierkorb';

/**
 * A deleted list stands for all its tasks. Tasks appear only if they were deleted on their own, and
 * only for those who may bring them back.
 */
export function listTrash(db: Database, userId: string): Trash {
  const deletedLists = db
    .select()
    .from(lists)
    .where(inTrash(userId))
    .orderBy(desc(lists.deletedAt))
    .all();
  const deletedTasks = db
    .select(taskColumns(userId))
    .from(tasks)
    .innerJoin(lists, eq(tasks.listId, lists.id))
    .where(
      and(
        accessibleTo(userId),
        isNotNull(tasks.deletedAt),
        ne(roleOf(userId), 'view'),
        goalIsThere,
      ),
    )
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

export function restoreList(db: Database, userId: string, listId: string) {
  db.transaction((tx) => {
    const { changes } = tx
      .update(lists)
      .set({ deletedAt: null })
      .where(and(eq(lists.id, listId), inTrash(userId)))
      .run();
    if (changes === 0) throw new Problem(404, gone);
    record(tx, { kind: 'list.restored', listId, actorId: userId });
  });
}

/** Only the mark is removed, so the task and its subtasks come back exactly as they were. */
export function restoreTask(db: Database, userId: string, taskId: string) {
  db.transaction((tx) => {
    const row = tx
      .select(getTableColumns(tasks))
      .from(tasks)
      .innerJoin(lists, eq(tasks.listId, lists.id))
      .where(
        and(eq(tasks.id, taskId), accessibleTo(userId), isNotNull(tasks.deletedAt), goalIsThere),
      )
      .get();
    if (!row) throw new Problem(404, gone);
    requireRole(tx, userId, row.listId, 'edit');
    // What was deleted before the goal stays in the trash.
    const together = descendantsOf(tx, taskId).filter(
      ({ deletedAt }) => deletedAt?.getTime() === row.deletedAt?.getTime(),
    );
    markDeleted(tx, [row, ...together], null);
    const goals = ancestorsOf(tx, row);
    if (goals[0]?.repeat) throw new Problem(409, goalsNeverRepeat);
    if (row.status !== 'done') reopen(tx, goals);
    record(tx, { kind: 'task.restored', listId: row.listId, actorId: userId, task: row });
  });
}

/** Deletes for good what has been in the trash for 30 days. */
export function emptyOldTrash(db: Database, now = new Date()) {
  const limit = keptUntil(now);
  db.transaction((tx) => {
    tx.delete(tasks).where(lte(tasks.deletedAt, limit)).run();
    dropUnusedTags(tx);
    tx.delete(lists).where(lte(lists.deletedAt, limit)).run();
  });
}
