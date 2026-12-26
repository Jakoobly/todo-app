import { and, desc, eq, gte, inArray, lt, or, type SQL } from 'drizzle-orm';
import type { Change, HistoryKind, HistoryPage } from '../../shared/history.ts';
import type { Database, Transaction } from '../db/database.ts';
import { events, lists, users } from '../db/schema.ts';
import { requireRole } from '../lists/lists.ts';

type Connection = Database | Transaction;

type NewEvent = {
  kind: HistoryKind;
  listId: string;
  /** Null when the app itself acts. */
  actorId: string | null;
  task?: { id: string; title: string };
  /** Where a moved task was before. */
  fromListId?: string;
  changes?: Change[];
};

const textLimit = 300;
const shorten = (text: string) =>
  text.length > textLimit ? `${text.slice(0, textLimit)} …` : text;

/** Must run in the same transaction as the change, so that there is never one without the other. */
export function record(tx: Transaction, { task, changes = [], ...event }: NewEvent) {
  tx.insert(events)
    .values({
      ...event,
      taskId: task?.id ?? null,
      taskTitle: task?.title ?? null,
      changes: changes.map((change) =>
        change.field === 'notes' || change.field === 'after'
          ? { ...change, from: shorten(change.from), to: shorten(change.to) }
          : change,
      ),
    })
    .run();
}

const pageSize = 50;

type Source = {
  listId: string;
  taskId?: string;
  /** Stands for people whose account is gone. */
  formerMember: string;
};

/**
 * What happened since the list is shared. Earlier entries stay hidden from everyone, because they
 * come from a time when the list was private.
 */
export function readHistory(
  db: Connection,
  userId: string,
  { listId, taskId, formerMember }: Source,
  before?: number,
): HistoryPage {
  requireRole(db, userId, listId, 'view');
  const list = db.select().from(lists).where(eq(lists.id, listId)).get();
  if (!list?.sharedSince) return { entries: [], hasMore: false };

  const source: SQL | undefined = taskId
    ? and(eq(events.listId, listId), eq(events.taskId, taskId))
    : or(eq(events.listId, listId), eq(events.fromListId, listId));
  const rows = db
    .select({ event: events, actor: users.name })
    .from(events)
    .leftJoin(users, eq(users.id, events.actorId))
    .where(
      and(
        source,
        gte(events.createdAt, list.sharedSince),
        before === undefined ? undefined : lt(events.id, before),
      ),
    )
    .orderBy(desc(events.id))
    .limit(pageSize + 1)
    .all();
  const page = rows.slice(0, pageSize);
  const nameOf = readNames(
    db,
    page.flatMap(({ event }) => event.changes),
    formerMember,
  );

  return {
    hasMore: rows.length > pageSize,
    entries: page.map(({ event, actor }) => ({
      id: event.id,
      kind: event.kind,
      actor,
      task: event.taskTitle,
      // The rest of the change already belongs to the other list.
      changes: event.changes
        .filter(({ field }) => event.listId === listId || field === 'list')
        .map((change) =>
          change.field === 'assignee' || change.field === 'member'
            ? { ...change, from: nameOf(change.from), to: nameOf(change.to) }
            : change,
        ),
      createdAt: event.createdAt.toISOString(),
    })),
  };
}

/** Names are looked up when reading, so that they disappear together with the account. */
function readNames(db: Connection, changes: Change[], formerMember: string) {
  const ids = changes.flatMap((change) =>
    change.field === 'assignee' || change.field === 'member' ? [change.from, change.to] : [],
  );
  const names = new Map(
    db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(
        inArray(
          users.id,
          ids.filter((id) => id !== null),
        ),
      )
      .all()
      .map(({ id, name }) => [id, name]),
  );
  return (id: string | null) => id && (names.get(id) ?? formerMember);
}
