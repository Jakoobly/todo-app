import { eq, inArray } from 'drizzle-orm';
import type { Transaction } from '../db/database.ts';
import { tasks } from '../db/schema.ts';
import { Problem } from '../problem.ts';
import { requireFree } from './dependencies.ts';

export type StoredRow = typeof tasks.$inferSelect;

/** From the direct goal up to the top. */
export function ancestorsOf(tx: Transaction, { parentId }: StoredRow): StoredRow[] {
  const parent = parentId && tx.select().from(tasks).where(eq(tasks.id, parentId)).get();
  return parent ? [parent, ...ancestorsOf(tx, parent)] : [];
}

/** Everything below, on all levels, including what is in the trash. */
export function descendantsOf(tx: Transaction, ...ids: string[]): StoredRow[] {
  if (ids.length === 0) return [];
  const children = tx.select().from(tasks).where(inArray(tasks.parentId, ids)).all();
  return [...children, ...descendantsOf(tx, ...children.map(({ id }) => id))];
}

const setAll = (
  tx: Transaction,
  rows: StoredRow[],
  values: Partial<Pick<StoredRow, 'deletedAt' | 'status' | 'completedAt'>>,
) =>
  tx
    .update(tasks)
    .set(values)
    .where(
      inArray(
        tasks.id,
        rows.map(({ id }) => id),
      ),
    )
    .run();

/** The same time for all of them shows later that they were deleted together. */
export function markDeleted(tx: Transaction, rows: StoredRow[], deletedAt: Date | null) {
  setAll(
    tx,
    rows.filter((row) => (deletedAt ? !row.deletedAt : row.deletedAt)),
    { deletedAt },
  );
}

/** A goal is only done as long as everything below it is. */
export function reopen(tx: Transaction, rows: StoredRow[]): boolean {
  const done = rows.filter(({ status }) => status === 'done');
  if (done.length > 0) setAll(tx, done, { status: 'open', completedAt: null });
  return done.length > 0;
}

/**
 * Part of completing a task. Also completes what is still open below, if the person agreed. The same time for all
 * of them shows later that they were completed together.
 */
export function finishDescendants(tx: Transaction, goal: StoredRow, agreed: boolean) {
  const open = descendantsOf(tx, goal.id).filter(
    ({ status, deletedAt }) => status !== 'done' && !deletedAt,
  );
  if (open.length > 0 && !agreed) {
    throw new Problem(409, 'Dieses Ziel hat noch offene Untertickets');
  }
  requireFree(tx, [goal, ...open]);
  setAll(tx, open, { status: 'done', completedAt: goal.completedAt });
}

/**
 * After a task was opened again: opens the goals above, and what was completed together with it.
 * Returns whether any other task changed.
 */
export function reopenRelated(tx: Transaction, before: StoredRow): boolean {
  const together = descendantsOf(tx, before.id).filter(
    ({ completedAt }) => completedAt?.getTime() === before.completedAt?.getTime(),
  );
  return reopen(tx, [...ancestorsOf(tx, before), ...together]);
}

/** Marks a task as edited when something was added to it. */
export const touch = (tx: Transaction, taskId: string) =>
  tx.update(tasks).set({ updatedAt: new Date() }).where(eq(tasks.id, taskId)).run();
