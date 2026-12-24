import { and, asc, eq, inArray, isNull, or, type SQL, sql } from 'drizzle-orm';
import type { z } from 'zod';
import type { List, ListRole, Member, orderSchema } from '../../shared/lists.ts';
import type { Database, Transaction } from '../db/database.ts';
import { listGroups, listMembers, lists, sections, users } from '../db/schema.ts';
import { record } from '../history/history.ts';
import { Problem } from '../problem.ts';
import { listGroupsOf, requireGroup } from './groups.ts';
import { checkOrder } from './order.ts';

type Connection = Database | Transaction;

/** Includes lists in the trash. */
export const ownedBy = (userId: string) => eq(lists.ownerId, userId);

// Written out, because Drizzle would shorten the column names inside a selection.
const membership = (userId: string, column: 'role' | 'position' | 'group_id') =>
  sql`(select m.${sql.raw(column)} from list_members m where m.list_id = lists.id and m.user_id = ${userId})`;

/** What the person may do with a list. Null for lists that are not shared with them. */
export const roleOf = (userId: string) =>
  sql<ListRole | null>`case when lists.owner_id = ${userId} then 'owner' else ${membership(userId, 'role')} end`;

/** The one rule for who may see a list. Everything that touches lists or tasks builds on it. */
export const accessibleTo = (userId: string) =>
  and(or(ownedBy(userId), sql`${membership(userId, 'role')} is not null`), isNull(lists.deletedAt));

/** True as soon as there is anyone besides the owner. */
export const isShared = sql`exists (select 1 from list_members m where m.list_id = lists.id)`;

export function isParticipant(db: Connection, listId: string, userId: string | null): boolean {
  if (userId === null) return false;
  const found = db
    .select({ role: roleOf(userId) })
    .from(lists)
    .where(eq(lists.id, listId))
    .get();
  return Boolean(found?.role);
}

const rank = { view: 0, edit: 1, owner: 2 };

/**
 * Makes sure that the person has at least the given role. Unknown and foreign lists look alike, so
 * that nobody learns which ids exist.
 */
export function requireRole(
  db: Connection,
  userId: string,
  listId: string,
  needed: ListRole,
): ListRole {
  const found = db
    .select({ role: roleOf(userId) })
    .from(lists)
    .where(and(eq(lists.id, listId), accessibleTo(userId)))
    .get();
  if (!found?.role) throw new Problem(404, 'Diese Liste gibt es nicht mehr');
  if (rank[found.role] < rank[needed]) {
    throw new Problem(
      403,
      needed === 'owner'
        ? 'Das darf nur, wem die Liste gehört'
        : 'Du darfst diese Liste nur ansehen',
    );
  }
  return found.role;
}

function selectLists(db: Connection, userId: string, condition?: SQL): List[] {
  const position = sql`case when lists.owner_id = ${userId} then lists.position else ${membership(userId, 'position')} end`;
  const rows = db
    .select({
      id: lists.id,
      name: lists.name,
      role: roleOf(userId),
      groupId: sql<
        string | null
      >`case when lists.owner_id = ${userId} then lists.group_id else ${membership(userId, 'group_id')} end`,
    })
    .from(lists)
    .where(and(accessibleTo(userId), condition))
    .orderBy(asc(position), asc(lists.createdAt), asc(lists.id))
    .all();
  const ids = rows.map(({ id }) => id);
  const members = membersOf(db, ids);
  const parts = Map.groupBy(
    db
      .select()
      .from(sections)
      .where(inArray(sections.listId, ids))
      .orderBy(asc(sections.position), asc(sections.createdAt), asc(sections.id))
      .all(),
    ({ listId }) => listId,
  );
  return rows.flatMap(({ role, ...list }) =>
    role
      ? [
          {
            ...list,
            role,
            members: members.get(list.id) ?? [],
            sections: (parts.get(list.id) ?? []).map(({ id, name }) => ({ id, name })),
          },
        ]
      : [],
  );
}

function membersOf(db: Connection, listIds: string[]): Map<string, Member[]> {
  const owners = db
    .select({ listId: lists.id, id: users.id, name: users.name })
    .from(lists)
    .innerJoin(users, eq(users.id, lists.ownerId))
    .where(inArray(lists.id, listIds))
    .all();
  const others = db
    .select({
      listId: listMembers.listId,
      id: users.id,
      name: users.name,
      role: listMembers.role,
    })
    .from(listMembers)
    .innerJoin(users, eq(users.id, listMembers.userId))
    .where(inArray(listMembers.listId, listIds))
    .orderBy(asc(listMembers.createdAt), asc(users.id))
    .all();
  const result = new Map<string, Member[]>();
  for (const { listId, id, name } of owners) result.set(listId, [{ id, name, role: 'owner' }]);
  for (const { listId, ...member } of others) result.get(listId)?.push(member);
  return result;
}

export const listLists = (db: Connection, userId: string): List[] => selectLists(db, userId);

function getList(db: Connection, userId: string, listId: string): List {
  const [list] = selectLists(db, userId, eq(lists.id, listId));
  if (!list) throw new Problem(404, 'Diese Liste gibt es nicht mehr');
  return list;
}

/** New lists go to the end of the person's overview, which mixes own and shared ones. */
export const nextPosition = (userId: string) =>
  sql<number>`(select coalesce(max(position), 0) + 1 from (
    select position from lists where owner_id = ${userId}
    union all select position from list_members where user_id = ${userId}))`;

export function createList(db: Database, userId: string, name: string): List {
  return db.transaction((tx) => {
    const { id } = tx
      .insert(lists)
      .values({ ownerId: userId, name, position: nextPosition(userId) })
      .returning({ id: lists.id })
      .get();
    record(tx, { kind: 'list.created', listId: id, actorId: userId });
    return getList(tx, userId, id);
  });
}

export function renameList(db: Database, userId: string, listId: string, name: string): List {
  return db.transaction((tx) => {
    requireRole(tx, userId, listId, 'edit');
    const before = getList(tx, userId, listId);
    if (before.name === name) return before;
    record(tx, {
      kind: 'list.renamed',
      listId,
      actorId: userId,
      changes: [{ field: 'name', from: before.name, to: name }],
    });
    tx.update(lists).set({ name }).where(eq(lists.id, listId)).run();
    return getList(tx, userId, listId);
  });
}

/** Moves the list with all its tasks to the trash, for everyone. */
export function trashList(db: Database, userId: string, listId: string) {
  db.transaction((tx) => {
    requireRole(tx, userId, listId, 'owner');
    record(tx, { kind: 'list.deleted', listId, actorId: userId });
    tx.update(lists).set({ deletedAt: new Date() }).where(eq(lists.id, listId)).run();
  });
}

type Place = Partial<Pick<typeof lists.$inferSelect, 'position' | 'groupId'>>;

/** Order and group are personal, so members keep theirs next to their membership. */
function place(tx: Transaction, userId: string, { id, role }: List, values: Place) {
  if (role === 'owner') {
    tx.update(lists).set(values).where(eq(lists.id, id)).run();
  } else {
    tx.update(listMembers)
      .set(values)
      .where(and(eq(listMembers.listId, id), eq(listMembers.userId, userId)))
      .run();
  }
}

export function chooseGroup(db: Database, userId: string, listId: string, groupId: string | null) {
  return db.transaction((tx) => {
    const list = getList(tx, userId, listId);
    if (groupId) requireGroup(tx, userId, groupId);
    place(tx, userId, list, { groupId });
    return getList(tx, userId, listId);
  });
}

/**
 * Puts the lists and groups into the given order, only for this person. Lists that are missing, for
 * example because another device just added them, follow at the end.
 */
export function orderLists(db: Database, userId: string, order: z.output<typeof orderSchema>) {
  return db.transaction((tx) => {
    const current = new Map(listLists(tx, userId).map((list) => [list.id, list]));
    const groups = listGroupsOf(tx, userId).map(({ id }) => id);
    checkOrder(order, new Set(current.keys()), new Set(groups));
    [...new Set([...order.ids, ...current.keys()])].forEach((id, position) => {
      const list = current.get(id);
      const groupId = order.under[id];
      if (list)
        place(tx, userId, list, { position, ...(groupId === undefined ? {} : { groupId }) });
    });
    [...new Set([...order.headings, ...groups])].forEach((id, position) => {
      tx.update(listGroups).set({ position }).where(eq(listGroups.id, id)).run();
    });
    return listLists(tx, userId);
  });
}
