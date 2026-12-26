import { and, asc, desc, eq, gte, isNotNull, isNull, ne, or, type SQL, sql } from 'drizzle-orm';
import type { Task, TaskPage } from '../../shared/tasks.ts';
import type { Database } from '../db/database.ts';
import { foldText } from '../db/fold.ts';
import { tasks } from '../db/schema.ts';
import { isShared } from '../lists/lists.ts';
import { selectTasks, toTask } from './tasks.ts';

const dateIn = (instant: number, timeZone: string) =>
  Temporal.Instant.fromEpochMilliseconds(instant)
    .toZonedDateTimeISO(timeZone)
    .toPlainDate()
    .toString();

/**
 * The day on which the task appears for a person in this time zone. A date without a time is the
 * same day everywhere.
 */
const dayOf = ({ due, dueAt }: Pick<Task, 'due' | 'dueAt'>, timeZone: string): string =>
  due?.time && dueAt ? dateIn(Date.parse(dueAt), timeZone) : (due?.date ?? '');

/** Open tasks with a date, by day. Within a day, those without a time come first. */
export function listPlanned(db: Database, userId: string, timeZone: string): Task[] {
  return selectTasks(db, userId, and(isNotNull(tasks.dueDate), ne(tasks.status, 'done')))
    .all()
    .map((row) => {
      const task = toTask(row);
      const time = task.due?.time ? (task.dueAt ?? '') : '';
      return { task, key: `${dayOf(task, timeZone)} ${time} ${task.id}` };
    })
    .toSorted((a, b) => (a.key < b.key ? -1 : 1))
    .map(({ task }) => task);
}

/** What others take care of does not belong to the day of this person. */
const isForPerson = (userId: string) => or(isNull(tasks.assigneeId), eq(tasks.assigneeId, userId));

/** How much this person's day already saw completed, subtasks included. */
export function countDoneToday(db: Database, userId: string, timeZone: string): number {
  const now = Temporal.Instant.fromEpochMilliseconds(Date.now());
  const startOfDay = now.toZonedDateTimeISO(timeZone).startOfDay().epochMilliseconds;
  return selectTasks(
    db,
    userId,
    and(
      eq(tasks.status, 'done'),
      gte(tasks.completedAt, new Date(startOfDay)),
      isForPerson(userId),
    ),
  ).all().length;
}

const isUrgent = ({ priority }: Task) => priority === 'high';

/**
 * Everything that is due up to and including today, except what others take care of. High priority
 * comes first. Any other priority changes nothing, because the rows do not show it.
 */
export function listToday(db: Database, userId: string, timeZone: string): Task[] {
  const today = dateIn(Date.now(), timeZone);
  return listPlanned(db, userId, timeZone)
    .filter(
      ({ assigneeId, ...task }) =>
        (assigneeId === null || assigneeId === userId) && dayOf(task, timeZone) <= today,
    )
    .toSorted((a, b) => Number(isUrgent(b)) - Number(isUrgent(a)));
}

const datedFirst = (query: ReturnType<typeof selectTasks>): Task[] =>
  query
    .orderBy(asc(tasks.createdAt), asc(tasks.id))
    .all()
    .map(toTask)
    .toSorted((a, b) => (a.dueAt ?? '9').localeCompare(b.dueAt ?? '9'));

/** Open tasks that this person takes care of in shared lists, those with a date first. */
export const listAssigned = (db: Database, userId: string): Task[] =>
  datedFirst(
    selectTasks(db, userId, and(eq(tasks.assigneeId, userId), isShared, ne(tasks.status, 'done'))),
  );

/** Open tasks that somebody marked, those with a date first. */
export const listFlagged = (db: Database, userId: string): Task[] =>
  datedFirst(selectTasks(db, userId, and(eq(tasks.flagged, true), ne(tasks.status, 'done'))));

/** The spaces between the names keep a word from matching across two tags. */
const tagNames = sql`coalesce((select group_concat(g.name, ' ')
  from task_tags t join tags g on g.id = t.tag_id where t.task_id = tasks.id), '')`;

const resultLimit = 100;

type Search = { text: string; archive: boolean };

/** Finds tasks that contain every word somewhere in title, notes, place or tags. */
export function searchTasks(db: Database, userId: string, { text, archive }: Search): TaskPage {
  const words = foldText(text)
    .split(/\s+/)
    // Tags are shown with this sign, but stored without it.
    .map((word) => word.replace(/^#/, ''))
    .filter(Boolean);
  if (words.length === 0) return { tasks: [], hasMore: false };
  const content = sql`fold(${tasks.title} || ' ' || ${tasks.notes} || ' ' || ${tasks.place} || ' ' || ${tagNames})`;
  const conditions: (SQL | undefined)[] = words.map((word) => sql`instr(${content}, ${word}) > 0`);
  if (!archive) conditions.push(ne(tasks.status, 'done'));

  const rows = selectTasks(db, userId, and(...conditions))
    // Open tasks first, then the latest ones.
    .orderBy(eq(tasks.status, 'done'), desc(tasks.createdAt), desc(tasks.id))
    .limit(resultLimit + 1)
    .all();
  return { tasks: rows.slice(0, resultLimit).map(toTask), hasMore: rows.length > resultLimit };
}
