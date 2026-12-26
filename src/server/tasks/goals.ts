import { eq, inArray, sql } from 'drizzle-orm';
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

type Values = Parameters<ReturnType<typeof updateTasks>['set']>[0];
const updateTasks = (tx: Transaction) => tx.update(tasks);

const setAll = (tx: Transaction, rows: StoredRow[], values: Values) =>
  updateTasks(tx)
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

/**
 * A goal is only done as long as everything below it is. What was completed together with a goal
 * goes back to what it was before, everything else is open.
 */
export function reopen(tx: Transaction, rows: StoredRow[]): boolean {
  const done = rows.filter(({ status }) => status === 'done');
  if (done.length > 0) {
    const status = sql`coalesce(${tasks.statusBefore}, 'open')`;
    setAll(tx, done, { status, statusBefore: null, completedAt: null });
  }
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
    throw new Problem(409, 'goalStillOpen');
  }
  requireFree(tx, [goal, ...open]);
  // SQLite reads the old status here, whatever else the statement sets.
  const statusBefore = sql`${tasks.status}`;
  setAll(tx, open, { status: 'done', statusBefore, completedAt: goal.completedAt });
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
