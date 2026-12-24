import { and, asc, eq, inArray, isNull, ne, notInArray, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/sqlite-core';
import type { Candidates } from '../../shared/tasks.ts';
import type { Database, Transaction } from '../db/database.ts';
import { taskDependencies, tasks } from '../db/schema.ts';
import { Problem } from '../problem.ts';
import { requireTask } from './tasks.ts';

type Connection = Database | Transaction;

/** Every task of the list with what has to be done before it: its subtasks and its predecessors. */
function requirementsIn(db: Connection, listId: string): Map<string, string[]> {
  const requirements = new Map<string, string[]>();
  const add = (id: string, needed: string) =>
    requirements.set(id, [...(requirements.get(id) ?? []), needed]);
  // Includes the trash, because everything in it can come back.
  for (const { id, parentId } of db.select().from(tasks).where(eq(tasks.listId, listId)).all()) {
    if (parentId) add(parentId, id);
  }
  const dependencies = db
    .select({ taskId: taskDependencies.taskId, afterId: taskDependencies.afterId })
    .from(taskDependencies)
    .innerJoin(tasks, eq(tasks.id, taskDependencies.taskId))
    .where(eq(tasks.listId, listId))
    .all();
  for (const { taskId, afterId } of dependencies) add(taskId, afterId);
  return requirements;
}

/** The task itself and everything that can only be done after it, directly or not. */
function waitingFor(db: Connection, listId: string, taskId: string): Set<string> {
  const requirements = requirementsIn(db, listId);
  const found = new Set([taskId]);
  // A set also visits what is added while going through it.
  for (const id of found) {
    for (const [waiting, needed] of requirements) if (needed.includes(id)) found.add(waiting);
  }
  return found;
}

/** What the task could wait for: open tasks of its list that do not wait for it themselves. */
export function listCandidates(db: Database, userId: string, taskId: string): Candidates {
  const { listId } = requireTask(db, userId, taskId, 'edit');
  const goals = alias(tasks, 'goals');
  return db
    .select({ id: tasks.id, title: tasks.title, goal: goals.title })
    .from(tasks)
    .leftJoin(goals, eq(goals.id, tasks.parentId))
    .where(
      and(
        eq(tasks.listId, listId),
        isNull(tasks.deletedAt),
        ne(tasks.status, 'done'),
        notInArray(tasks.id, [...waitingFor(db, listId, taskId)]),
      ),
    )
    .orderBy(asc(tasks.level), asc(tasks.position), asc(tasks.id))
    .all();
}

const titleOf = (tx: Transaction, id: string) =>
  tx.select({ title: tasks.title }).from(tasks).where(eq(tasks.id, id)).get()?.title;

/** Replaces the predecessors. Those in the trash stay, so that they count again once restored. */
export function setDependencies(
  tx: Transaction,
  { id: taskId, listId }: { id: string; listId: string },
  after: string[],
) {
  const inList = and(eq(tasks.listId, listId), isNull(tasks.deletedAt));
  const visible = tx.select({ id: tasks.id }).from(tasks).where(inList);
  tx.delete(taskDependencies)
    .where(and(eq(taskDependencies.taskId, taskId), inArray(taskDependencies.afterId, visible)))
    .run();
  const known = new Set(visible.all().map(({ id }) => id));
  const waiting = waitingFor(tx, listId, taskId);
  for (const afterId of new Set(after)) {
    if (!known.has(afterId)) throw new Problem(400, 'Diese Aufgabe gibt es in der Liste nicht');
    if (waiting.has(afterId)) {
      throw new Problem(400, `Das geht im Kreis: „${titleOf(tx, afterId)}“ wartet schon hierauf`);
    }
    tx.insert(taskDependencies).values({ taskId, afterId }).run();
  }
}

/** After a move: tasks only wait for tasks of their own list. */
export function dropForeignDependencies(tx: Transaction) {
  tx.run(sql`delete from task_dependencies where
    (select list_id from tasks where id = task_id) <> (select list_id from tasks where id = after_id)`);
}

/** Refuses to complete tasks while something open has to be done first. */
export function requireFree(tx: Transaction, completing: { id: string }[]) {
  const ids = completing.map(({ id }) => id);
  const blocker = tx
    .select({ taskId: taskDependencies.taskId, title: tasks.title })
    .from(taskDependencies)
    .innerJoin(tasks, eq(tasks.id, taskDependencies.afterId))
    .where(
      and(
        inArray(taskDependencies.taskId, ids),
        notInArray(taskDependencies.afterId, ids),
        isNull(tasks.deletedAt),
        ne(tasks.status, 'done'),
      ),
    )
    .get();
  if (!blocker) return;
  const blocked = titleOf(tx, blocker.taskId);
  throw new Problem(409, `„${blocked}“ geht erst nach „${blocker.title}“`);
}
