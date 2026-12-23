import { and, asc, eq, getTableColumns, isNull, ne, type SQL, sql } from 'drizzle-orm';
import type { z } from 'zod';
import type { Due } from '../../shared/due.ts';
import type { createTaskSchema, Status, Task, updateTaskSchema } from '../../shared/tasks.ts';
import type { Database, Transaction } from '../db/database.ts';
import { lists, tasks } from '../db/schema.ts';
import { dueInstant, endInstant, isValidPeriod } from '../due.ts';
import { accessibleTo, findList } from '../lists/lists.ts';

type Row = typeof tasks.$inferSelect;
type Connection = Database | Transaction;

/** A problem with the input, described in words for the person. */
export class TaskError extends Error {
  override name = 'TaskError';
}

const dueOf = (row: Row): Due | null =>
  row.dueDate && row.dueTimeZone
    ? {
        date: row.dueDate,
        time: row.dueTime,
        timeZone: row.dueTimeZone,
        end:
          row.dueEndDate && row.dueEndTime ? { date: row.dueEndDate, time: row.dueEndTime } : null,
      }
    : null;

const dueColumns = (due: Due | null) => ({
  dueDate: due?.date ?? null,
  dueTime: due?.time ?? null,
  dueTimeZone: due?.timeZone ?? null,
  dueEndDate: due?.end?.date ?? null,
  dueEndTime: due?.end?.time ?? null,
});

export function toTask(row: Row): Task {
  const { id, listId, title, notes, priority, place, status, completedAt } = row;
  const due = dueOf(row);
  const dueAt = due && dueInstant(due);
  const overdueAt = due && (endInstant(due) ?? dueAt);
  return {
    id,
    listId,
    title,
    notes,
    priority,
    place,
    status,
    completedAt: completedAt?.toISOString() ?? null,
    due,
    dueAt: dueAt?.toISOString() ?? null,
    overdueAt: overdueAt?.toISOString() ?? null,
  };
}

/** Every read goes through here, so that no query can forget whose tasks these are. */
export const selectTasks = (db: Connection, userId: string, condition?: SQL) =>
  db
    .select(getTableColumns(tasks))
    .from(tasks)
    .innerJoin(lists, eq(tasks.listId, lists.id))
    .where(and(accessibleTo(userId), isNull(tasks.deletedAt), condition));

const chosenOrder = [asc(tasks.position), asc(tasks.createdAt), asc(tasks.id)];

const findRow = (db: Connection, userId: string, taskId: string) =>
  selectTasks(db, userId, eq(tasks.id, taskId)).get();

const openIn = (listId: string) => and(eq(tasks.listId, listId), ne(tasks.status, 'done'));

/** Undefined if the list does not exist for this person. */
export const listTasks = (db: Connection, userId: string, listId: string): Task[] | undefined =>
  findList(db, userId, listId) &&
  selectTasks(db, userId, openIn(listId))
    .orderBy(...chosenOrder)
    .all()
    .map(toTask);

const endOfList = (listId: string) =>
  sql<number>`(select coalesce(max(position), 0) + 1 from tasks where list_id = ${listId})`;

function checkDue(due: Due | null | undefined) {
  if (due && !isValidPeriod(due)) throw new TaskError('Das Ende muss nach dem Beginn liegen');
}

export function createTask(
  db: Database,
  userId: string,
  input: z.output<typeof createTaskSchema>,
): Task | undefined {
  const { due, listId, ...values } = input;
  checkDue(due);
  if (!findList(db, userId, listId)) return undefined;
  return toTask(
    db
      .insert(tasks)
      .values({ ...values, listId, ...dueColumns(due), position: endOfList(listId) })
      .returning()
      .get(),
  );
}

/** Completing twice keeps the first time, for example after a double tap. */
const statusColumns = (row: Row, status: Status) => ({
  status,
  completedAt: status === 'done' ? (row.completedAt ?? new Date()) : null,
});

export function updateTask(
  db: Database,
  userId: string,
  taskId: string,
  change: z.output<typeof updateTaskSchema>,
): Task | undefined {
  const { due, listId, status, ...values } = change;
  checkDue(due);
  return db.transaction((tx) => {
    const row = findRow(tx, userId, taskId);
    if (!row) return undefined;
    const moves = listId !== undefined && listId !== row.listId;
    if (moves && !findList(tx, userId, listId)) return undefined;
    tx.update(tasks)
      .set({
        // Always present, so that an empty change is still a valid statement.
        updatedAt: new Date(),
        ...values,
        ...(status === undefined ? {} : statusColumns(row, status)),
        ...(due === undefined ? {} : dueColumns(due)),
        ...(moves ? { listId, position: endOfList(listId) } : {}),
      })
      .where(eq(tasks.id, taskId))
      .run();
    const updated = findRow(tx, userId, taskId);
    return updated && toTask(updated);
  });
}

export function trashTask(db: Database, userId: string, taskId: string): boolean {
  return db.transaction((tx) => {
    if (!findRow(tx, userId, taskId)) return false;
    tx.update(tasks).set({ deletedAt: new Date() }).where(eq(tasks.id, taskId)).run();
    return true;
  });
}

/** Same rules as for lists: unknown ids are refused, missing ones follow at the end. */
export function orderTasks(db: Database, userId: string, listId: string, ids: string[]): boolean {
  return db.transaction((tx) => {
    const current = selectTasks(tx, userId, openIn(listId))
      .orderBy(...chosenOrder)
      .all()
      .map(({ id }) => id);
    const known = new Set(current);
    if (!findList(tx, userId, listId) || !ids.every((id) => known.has(id))) return false;
    [...new Set([...ids, ...current])].forEach((id, position) => {
      tx.update(tasks).set({ position }).where(eq(tasks.id, id)).run();
    });
    return true;
  });
}
