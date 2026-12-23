import { and, asc, eq, getTableColumns, isNull, ne, type SQL, sql } from 'drizzle-orm';
import type { z } from 'zod';
import type { Due } from '../../shared/due.ts';
import type { Repeat } from '../../shared/repeat.ts';
import type { createTaskSchema, Status, Task, updateTaskSchema } from '../../shared/tasks.ts';
import type { Database, Transaction } from '../db/database.ts';
import { lists, tasks } from '../db/schema.ts';
import { dueInstant, endInstant, isValidPeriod } from '../due.ts';
import { accessibleTo, findList } from '../lists/lists.ts';
import { nextOccurrence } from './repeat.ts';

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
  const { id, listId, title, notes, priority, place, status, completedAt, repeat } = row;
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
    repeat,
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

const repeatNeedsDate = 'Eine Wiederholung braucht ein Datum';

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
  if (values.repeat && !due) throw new TaskError(repeatNeedsDate);
  if (!findList(db, userId, listId)) return undefined;
  return toTask(
    db
      .insert(tasks)
      .values({
        ...values,
        listId,
        ...dueColumns(due),
        repeatAnchor: values.repeat && due ? due.date : null,
        position: endOfList(listId),
      })
      .returning()
      .get(),
  );
}

/** Completing twice keeps the first time, for example after a double tap. */
const statusColumns = (row: Row, status: Status) => ({
  status,
  completedAt: status === 'done' ? (row.completedAt ?? new Date()) : null,
});

/** A new date or unit starts a new rhythm. Any other change keeps the old one. */
function repeatColumns(row: Row, repeat: Repeat | null, dueDate: string | null) {
  if (!repeat) return { repeat: null, repeatAnchor: null };
  if (!dueDate) throw new TaskError(repeatNeedsDate);
  const keepsRhythm = dueDate === row.dueDate && repeat.unit === row.repeat?.unit;
  return { repeat, repeatAnchor: keepsRhythm ? row.repeatAnchor : dueDate };
}

function createFollower(tx: Transaction, row: Row) {
  const due = dueOf(row);
  if (!due || !row.repeat || !row.repeatAnchor || !row.completedAt) return;
  const { repeat, repeatAnchor: anchor, completedAt } = row;
  const next = nextOccurrence({ due, repeat, anchor, completedAt });
  if (!next) return;
  const now = new Date();
  tx.insert(tasks)
    .values({
      listId: row.listId,
      title: row.title,
      notes: row.notes,
      priority: row.priority,
      place: row.place,
      position: row.position,
      ...dueColumns(next.due),
      repeat: next.repeat,
      repeatAnchor: next.anchor,
      repeatedFromId: row.id,
      // Equal times mean "never edited", see removeFollower.
      createdAt: now,
      updatedAt: now,
    })
    .run();
}

/** Keeps the rule that a series has only one open task when a finished one is opened again. */
function removeFollower(tx: Transaction, row: Row) {
  const follower = tx.select().from(tasks).where(eq(tasks.repeatedFromId, row.id)).get();
  if (!follower) return;
  const isFollower = eq(tasks.id, follower.id);
  if (follower.status === 'done') {
    // The series has moved on, so the old task comes back as a single one.
    tx.update(tasks).set({ repeat: null, repeatAnchor: null }).where(eq(tasks.id, row.id)).run();
  } else if (follower.updatedAt.getTime() === follower.createdAt.getTime()) {
    tx.delete(tasks).where(isFollower).run();
  } else {
    // Somebody already worked on it. The trash keeps their input.
    tx.update(tasks)
      .set({
        deletedAt: follower.deletedAt ?? new Date(),
        repeat: null,
        repeatAnchor: null,
        repeatedFromId: null,
      })
      .where(isFollower)
      .run();
  }
}

export function updateTask(
  db: Database,
  userId: string,
  taskId: string,
  change: z.output<typeof updateTaskSchema>,
): Task | undefined {
  const { due, listId, status, repeat, ...values } = change;
  checkDue(due);
  return db.transaction((tx) => {
    const row = findRow(tx, userId, taskId);
    if (!row) return undefined;
    const moves = listId !== undefined && listId !== row.listId;
    if (moves && !findList(tx, userId, listId)) return undefined;
    const nextRepeat = repeat === undefined ? row.repeat : repeat;
    const nextDate = due === undefined ? row.dueDate : (due?.date ?? null);
    tx.update(tasks)
      .set({
        // Always present, so that an empty change is still a valid statement.
        updatedAt: new Date(),
        ...values,
        ...(status === undefined ? {} : statusColumns(row, status)),
        ...(due === undefined ? {} : dueColumns(due)),
        ...repeatColumns(row, nextRepeat, nextDate),
        ...(moves ? { listId, position: endOfList(listId) } : {}),
      })
      .where(eq(tasks.id, taskId))
      .run();
    const updated = findRow(tx, userId, taskId);
    if (!updated) return undefined;
    if (row.status !== 'done' && updated.status === 'done') createFollower(tx, updated);
    if (row.status === 'done' && updated.status !== 'done') removeFollower(tx, updated);
    const result = findRow(tx, userId, taskId);
    return result && toTask(result);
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
