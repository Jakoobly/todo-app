import { and, asc, eq, getTableColumns, isNull, ne, type SQL, sql } from 'drizzle-orm';
import type { z } from 'zod';
import type { Due } from '../../shared/due.ts';
import type { ListRole } from '../../shared/lists.ts';
import type { Repeat } from '../../shared/repeat.ts';
import type { orderSchema } from '../../shared/lists.ts';
import {
  type createTaskSchema,
  maxLevel,
  type Status,
  type Task,
  type TaskWithSubtasks,
  type updateTaskSchema,
} from '../../shared/tasks.ts';
import type { Database, Transaction } from '../db/database.ts';
import { lists, sections, tasks } from '../db/schema.ts';
import { dueInstant, endInstant, isValidPeriod } from '../due.ts';
import { record } from '../history/history.ts';
import {
  ancestorsOf,
  finishDescendants,
  descendantsOf,
  markDeleted,
  reopen,
  reopenRelated,
  type StoredRow,
  touch,
} from './goals.ts';
import { changesBetween } from './changes.ts';
import { dropForeignDependencies, setDependencies } from './dependencies.ts';
import { accessibleTo, isParticipant, isShared, requireRole, roleOf } from '../lists/lists.ts';
import { checkOrder } from '../lists/order.ts';
import { requireSection, sectionIds } from '../lists/sections.ts';
import { Problem } from '../problem.ts';
import { moveTags, setTags, tagsOf } from './tags.ts';
import { nextOccurrence } from './repeat.ts';

/** A task together with what its list says about it. */
type Row = StoredRow & {
  ownerId: string;
  shared: number;
  commentCount: number;
  attachmentCount: number;
  subtaskTotal: number;
  subtaskDone: number;
  parentTitle: string | null;
  parentStatus: Status | null;
  parentReady: number;
  after: Task['after'];
  sectionName: string | null;
  tags: string[];
};
type Connection = Database | Transaction;

const dueOf = (row: StoredRow): Due | null =>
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
  const assigneeId = row.assigneeId ?? (row.shared ? null : row.ownerId);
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
    assigneeId,
    commentCount: row.commentCount,
    attachmentCount: row.attachmentCount,
    sectionId: row.sectionId,
    icon: row.icon,
    flagged: row.flagged,
    tags: row.tags,
    level: row.level,
    subtasks: { done: row.subtaskDone, total: row.subtaskTotal },
    parent:
      row.parentId && row.parentTitle !== null && row.parentStatus
        ? {
            id: row.parentId,
            title: row.parentTitle,
            status: row.parentStatus,
            ready: row.parentReady === 1,
          }
        : null,
    after: row.after,
    dueAt: dueAt?.toISOString() ?? null,
    overdueAt: overdueAt?.toISOString() ?? null,
  };
}

const parent = (column: 'title' | 'status') =>
  sql`(select p.${sql.raw(column)} from tasks p where p.id = tasks.parent_id)`;

/** What `toTask` needs, as this person sees it. Only works together with a join to the list. */
export const taskColumns = (userId: string) => ({
  ...getTableColumns(tasks),
  ownerId: lists.ownerId,
  shared: isShared.mapWith(Number),
  commentCount: sql<number>`(select count(*) from comments c where c.task_id = tasks.id)`,
  attachmentCount: sql<number>`(select count(*) from attachments a where a.task_id = tasks.id)`,
  subtaskTotal: sql<number>`(select count(*) from tasks s
    where s.parent_id = tasks.id and s.deleted_at is null)`,
  subtaskDone: sql<number>`(select count(*) from tasks s
    where s.parent_id = tasks.id and s.deleted_at is null and s.status = 'done')`,
  tags: sql`(select json_group_array(g.name order by g.key)
    from task_tags t join tags g on g.id = t.tag_id
    where t.task_id = tasks.id)`.mapWith((value: string): string[] => JSON.parse(value)),
  sectionName: sql<string | null>`(select s.name from sections s where s.id = tasks.section_id)`,
  parentTitle: sql<string | null>`${parent('title')}`,
  parentStatus: sql<Status | null>`${parent('status')}`,
  parentReady: sql<number>`exists (select 1 from tasks p
    where p.id = tasks.parent_id and p.status <> 'done'
      and (p.assignee_id = ${userId} or ${roleOf(userId)} <> 'view')
      and not exists (select 1 from tasks s
        where s.parent_id = p.id and s.deleted_at is null and s.status <> 'done')
      and not exists (select 1 from task_dependencies d join tasks a on a.id = d.after_id
        where d.task_id = p.id and a.deleted_at is null and a.status <> 'done'))`,
  after: sql`(select json_group_array(
      json_object('id', a.id, 'title', a.title, 'done', json(iif(a.status = 'done', 'true', 'false')))
      order by a.position, a.id)
    from task_dependencies d join tasks a on a.id = d.after_id
    where d.task_id = tasks.id and a.deleted_at is null)`.mapWith((value: string): Task['after'] =>
    JSON.parse(value),
  ),
});

/** Every read goes through here, so that no query can forget whose tasks these are. */
export const selectTasks = (db: Connection, userId: string, condition?: SQL) =>
  db
    .select(taskColumns(userId))
    .from(tasks)
    .innerJoin(lists, eq(tasks.listId, lists.id))
    .where(and(accessibleTo(userId), isNull(tasks.deletedAt), condition));

const chosenOrder = [asc(tasks.position), asc(tasks.createdAt), asc(tasks.id)];

function findRow(db: Connection, userId: string, taskId: string): Row {
  const row = selectTasks(db, userId, eq(tasks.id, taskId)).get();
  if (!row) throw new Problem(404, 'taskGone');
  return row;
}

/** Finds a task and makes sure that the person has at least the given role in its list. */
export function requireTask(db: Connection, userId: string, taskId: string, needed: ListRole): Row {
  const row = findRow(db, userId, taskId);
  requireRole(db, userId, row.listId, needed);
  return row;
}

/** Subtasks are shown with their goal, not in the list. */
const openIn = (listId: string) =>
  and(eq(tasks.listId, listId), isNull(tasks.parentId), ne(tasks.status, 'done'));

export function listTasks(db: Connection, userId: string, listId: string): Task[] {
  requireRole(db, userId, listId, 'view');
  return selectTasks(db, userId, openIn(listId))
    .orderBy(...chosenOrder)
    .all()
    .map(toTask);
}

/** A task with its direct subtasks, including those that are done. */
export function readTask(db: Connection, userId: string, taskId: string): TaskWithSubtasks {
  const task = toTask(findRow(db, userId, taskId));
  const subtasks = selectTasks(db, userId, eq(tasks.parentId, taskId))
    .orderBy(...chosenOrder)
    .all()
    .map(toTask);
  return { task, subtasks };
}

/** Sorting is no edit of a task. Without this, every update sets a new time, see removeFollower. */
const sameTime = { updatedAt: sql`${tasks.updatedAt}` };

const endOfList = (listId: string) =>
  sql<number>`(select coalesce(max(position), 0) + 1 from tasks where list_id = ${listId})`;

function requireParticipant(db: Connection, listId: string, userId: string | null) {
  if (userId !== null && !isParticipant(db, listId, userId)) {
    throw new Problem(400, 'notAMember');
  }
}

function checkDue(due: Due | null | undefined) {
  if (due && !isValidPeriod(due)) throw new Problem(400, 'endBeforeStart');
}

export function createTask(
  db: Database,
  userId: string,
  input: z.output<typeof createTaskSchema>,
): Task {
  const { due, listId, tags, ...values } = input;
  checkDue(due);
  if (values.repeat && !due) throw new Problem(400, 'repeatNeedsDate');
  return db.transaction((tx) => {
    requireRole(tx, userId, listId, 'edit');
    // Sent again, because the first answer never arrived. A task of strangers looks like none.
    if (values.id && tx.select().from(tasks).where(eq(tasks.id, values.id)).get()) {
      return toTask(findRow(tx, userId, values.id));
    }
    requireParticipant(tx, listId, values.assigneeId);
    // Subtasks appear with their goal, whatever section that is in.
    if (values.parentId) values.sectionId = null;
    if (values.sectionId) requireSection(tx, listId, values.sectionId);
    const level = values.parentId ? prepareGoal(tx, userId, values.parentId, listId) : 0;
    const { id } = tx
      .insert(tasks)
      .values({
        ...values,
        listId,
        level,
        ...dueColumns(due),
        repeatAnchor: values.repeat && due ? due.date : null,
        position: endOfList(listId),
      })
      .returning({ id: tasks.id })
      .get();
    setTags(tx, { id, listId }, tags);
    const task = toTask(findRow(tx, userId, id));
    record(tx, { kind: 'task.created', listId, actorId: userId, task });
    return task;
  });
}

/** Checks whether the task can take a subtask and returns the level of that subtask. */
function prepareGoal(tx: Transaction, userId: string, goalId: string, listId: string): number {
  const goal = findRow(tx, userId, goalId);
  if (goal.listId !== listId) {
    throw new Problem(400, 'subtaskOtherList');
  }
  if (goal.repeat) throw new Problem(400, 'goalsNeverRepeat');
  if (goal.level >= maxLevel) throw new Problem(400, 'tooDeep');
  touch(tx, goalId);
  reopen(tx, [goal, ...ancestorsOf(tx, goal)]);
  return goal.level + 1;
}

/** Completing twice keeps the first time, for example after a double tap. */
const statusColumns = (row: StoredRow, status: Status) => ({
  status,
  completedAt: status === 'done' ? (row.completedAt ?? new Date()) : null,
  ...(status === 'done' ? {} : { statusBefore: null }),
});

/** A new date or unit starts a new rhythm. Any other change keeps the old one. */
function repeatColumns(row: StoredRow, repeat: Repeat | null, dueDate: string | null) {
  if (!repeat) return { repeat: null, repeatAnchor: null };
  if (!dueDate) throw new Problem(400, 'repeatNeedsDate');
  const keepsRhythm = dueDate === row.dueDate && repeat.unit === row.repeat?.unit;
  return { repeat, repeatAnchor: keepsRhythm ? row.repeatAnchor : dueDate };
}

function createFollower(tx: Transaction, row: StoredRow) {
  const due = dueOf(row);
  if (!due || !row.repeat || !row.repeatAnchor || !row.completedAt) return;
  const { repeat, repeatAnchor: anchor, completedAt } = row;
  const next = nextOccurrence({ due, repeat, anchor, completedAt });
  if (!next) return;
  const now = new Date();
  const follower = tx
    .insert(tasks)
    .values({
      listId: row.listId,
      parentId: row.parentId,
      sectionId: row.sectionId,
      icon: row.icon,
      flagged: row.flagged,
      level: row.level,
      title: row.title,
      notes: row.notes,
      priority: row.priority,
      place: row.place,
      assigneeId: row.assigneeId,
      position: row.position,
      ...dueColumns(next.due),
      repeat: next.repeat,
      repeatAnchor: next.anchor,
      repeatedFromId: row.id,
      // Equal times mean "never edited", see removeFollower.
      createdAt: now,
      updatedAt: now,
    })
    .returning()
    .get();
  setTags(tx, follower, tagsOf(tx, row.id));
}

/** Keeps the rule that a series has only one open task when a finished one is opened again. */
function removeFollower(tx: Transaction, row: StoredRow) {
  const follower = tx.select().from(tasks).where(eq(tasks.repeatedFromId, row.id)).get();
  if (!follower) return;
  const isFollower = eq(tasks.id, follower.id);
  if (follower.status === 'done' || follower.listId !== row.listId) {
    // The series has moved on, so the old task comes back as a single one. That includes a follower
    // in another list, because this person may have no right to change anything there.
    tx.update(tasks).set({ repeat: null, repeatAnchor: null }).where(eq(tasks.id, row.id)).run();
  } else if (follower.updatedAt.getTime() === follower.createdAt.getTime()) {
    tx.delete(tasks).where(isFollower).run();
  } else {
    // Somebody already worked on it. The trash keeps their input. One time for everything, so that
    // the subtasks come back together with it.
    const deletedAt = follower.deletedAt ?? new Date();
    tx.update(tasks)
      .set({
        deletedAt,
        repeat: null,
        repeatAnchor: null,
        repeatedFromId: null,
      })
      .where(isFollower)
      .run();
    markDeleted(tx, descendantsOf(tx, follower.id), deletedAt);
  }
}

/** The history needs the name, because a section can be renamed or deleted later. */
const named = (row: Row) => ({ ...toTask(row), sectionName: row.sectionName ?? '' });

/** Everything below a goal moves along. */
function moveDescendants(tx: Transaction, goal: StoredRow) {
  for (const { id, assigneeId } of descendantsOf(tx, goal.id)) {
    const stays = isParticipant(tx, goal.listId, assigneeId);
    tx.update(tasks)
      .set({ listId: goal.listId, assigneeId: stays ? assigneeId : null })
      .where(eq(tasks.id, id))
      .run();
  }
}

export function updateTask(
  db: Database,
  userId: string,
  taskId: string,
  change: z.output<typeof updateTaskSchema>,
): Task {
  const {
    due,
    listId,
    status,
    repeat,
    assigneeId,
    completeSubtasks,
    after: afterIds,
    tags,
    ...values
  } = change;
  checkDue(due);
  return db.transaction((tx) => {
    const row = findRow(tx, userId, taskId);
    // Whoever takes care of a task may always say how far it is.
    const reportsStatus = row.assigneeId === userId && Object.keys(change).join() === 'status';
    requireRole(tx, userId, row.listId, reportsStatus ? 'view' : 'edit');
    const moves = listId !== undefined && listId !== row.listId;
    const targetList = moves ? listId : row.listId;
    if (moves) requireRole(tx, userId, targetList, 'edit');
    if (moves && row.parentId) {
      throw new Problem(400, 'subtaskKeepsList');
    }
    if (repeat && row.subtaskTotal > 0) throw new Problem(400, 'goalsNeverRepeat');
    if (assigneeId) requireParticipant(tx, targetList, assigneeId);
    if (values.sectionId) {
      if (row.parentId) throw new Problem(400, 'subtaskNoSection');
      requireSection(tx, targetList, values.sectionId);
    }
    const nextAssignee = assigneeId === undefined ? row.assigneeId : assigneeId;
    const nextRepeat = repeat === undefined ? row.repeat : repeat;
    const nextDate = due === undefined ? row.dueDate : (due?.date ?? null);
    tx.update(tasks)
      .set({
        // Always present, so that an empty change is still a valid statement.
        updatedAt: new Date(),
        ...(moves ? { listId, position: endOfList(listId), sectionId: null } : {}),
        ...values,
        ...(status === undefined ? {} : statusColumns(row, status)),
        ...(due === undefined ? {} : dueColumns(due)),
        ...repeatColumns(row, nextRepeat, nextDate),
        assigneeId: isParticipant(tx, targetList, nextAssignee) ? nextAssignee : null,
      })
      .where(eq(tasks.id, taskId))
      .run();
    const updated = findRow(tx, userId, taskId);
    if (moves) {
      moveDescendants(tx, updated);
      dropForeignDependencies(tx);
      moveTags(tx);
    }
    if (tags) setTags(tx, updated, tags);
    if (afterIds) setDependencies(tx, updated, afterIds);
    if (row.status !== 'done' && updated.status === 'done') {
      finishDescendants(tx, updated, completeSubtasks === true);
      createFollower(tx, updated);
    }
    if (row.status === 'done' && updated.status !== 'done') {
      removeFollower(tx, updated);
      if (reopenRelated(tx, row)) requireRole(tx, userId, row.listId, 'edit');
    }
    const after = findRow(tx, userId, taskId);
    const changes = changesBetween(named(row), named(after));
    if (changes.length > 0) {
      record(tx, {
        kind: 'task.changed',
        listId: targetList,
        ...(moves ? { fromListId: row.listId } : {}),
        actorId: userId,
        task: row,
        changes,
      });
    }
    return toTask(after);
  });
}

export function trashTask(db: Database, userId: string, taskId: string) {
  db.transaction((tx) => {
    const task = requireTask(tx, userId, taskId, 'edit');
    markDeleted(tx, [task, ...descendantsOf(tx, taskId)], new Date());
    record(tx, { kind: 'task.deleted', listId: task.listId, actorId: userId, task });
  });
}

/** Same rules as for lists: unknown ids are refused, missing ones follow at the end. */
export function orderTasks(
  db: Database,
  userId: string,
  listId: string,
  order: z.output<typeof orderSchema>,
): Task[] {
  return db.transaction((tx) => {
    requireRole(tx, userId, listId, 'edit');
    const current = listTasks(tx, userId, listId);
    const ids = current.map(({ id }) => id);
    const parts = sectionIds(tx, listId);
    checkOrder(order, new Set(ids), new Set(parts));
    const nextIds = [...new Set([...order.ids, ...ids])];
    nextIds.forEach((id, position) => {
      const sectionId = order.under[id];
      tx.update(tasks)
        .set({ position, ...sameTime, ...(sectionId === undefined ? {} : { sectionId }) })
        .where(eq(tasks.id, id))
        .run();
    });
    const nextParts = [...new Set([...order.headings, ...parts])];
    nextParts.forEach((id, position) => {
      tx.update(sections).set({ position }).where(eq(sections.id, id)).run();
    });
    const moved = current.some(({ id, sectionId }) => {
      const next = order.under[id];
      return next !== undefined && next !== sectionId;
    });
    if (moved || nextIds.join() !== ids.join() || nextParts.join() !== parts.join()) {
      record(tx, { kind: 'list.ordered', listId, actorId: userId });
    }
    return listTasks(tx, userId, listId);
  });
}

/** The same for the direct subtasks of a goal, including those that are done. */
export function orderSubtasks(
  db: Database,
  userId: string,
  goalId: string,
  order: string[],
): Task[] {
  return db.transaction((tx) => {
    const { listId } = requireTask(tx, userId, goalId, 'edit');
    const ids = readTask(tx, userId, goalId).subtasks.map(({ id }) => id);
    checkOrder({ ids: order, headings: [], under: {} }, new Set(ids), new Set());
    const nextIds = [...new Set([...order, ...ids])];
    nextIds.forEach((id, position) => {
      tx.update(tasks)
        .set({ position, ...sameTime })
        .where(eq(tasks.id, id))
        .run();
    });
    if (nextIds.join() !== ids.join()) {
      record(tx, { kind: 'list.ordered', listId, actorId: userId });
    }
    return readTask(tx, userId, goalId).subtasks;
  });
}
