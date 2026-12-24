import { and, asc, eq, sql } from 'drizzle-orm';
import type { z } from 'zod';
import type { changeGroupSchema, Group } from '../../shared/lists.ts';
import type { Database, Transaction } from '../db/database.ts';
import { listGroups } from '../db/schema.ts';
import { Problem } from '../problem.ts';

type Connection = Database | Transaction;

const maxGroups = 100;

export const listGroupsOf = (db: Connection, userId: string): Group[] =>
  db
    .select({ id: listGroups.id, name: listGroups.name, collapsed: listGroups.collapsed })
    .from(listGroups)
    .where(eq(listGroups.userId, userId))
    .orderBy(asc(listGroups.position), asc(listGroups.createdAt), asc(listGroups.id))
    .all();

const own = (userId: string, id: string) =>
  and(eq(listGroups.id, id), eq(listGroups.userId, userId));

/** Groups of others look like groups that do not exist. */
export function requireGroup(db: Connection, userId: string, id: string) {
  if (!db.select().from(listGroups).where(own(userId, id)).get()) {
    throw new Problem(404, 'Diese Gruppe gibt es nicht mehr');
  }
}

export function createGroup(db: Database, userId: string, name: string): Group[] {
  return db.transaction((tx) => {
    if (listGroupsOf(tx, userId).length >= maxGroups) {
      throw new Problem(409, `Mehr als ${maxGroups} Gruppen gehen nicht`);
    }
    const position = sql`(select coalesce(max(position), 0) + 1 from list_groups where user_id = ${userId})`;
    tx.insert(listGroups).values({ userId, name, position }).run();
    return listGroupsOf(tx, userId);
  });
}

export function changeGroup(
  db: Database,
  userId: string,
  id: string,
  change: z.output<typeof changeGroupSchema>,
): Group[] {
  return db.transaction((tx) => {
    requireGroup(tx, userId, id);
    if (Object.keys(change).length > 0) {
      tx.update(listGroups).set(change).where(own(userId, id)).run();
    }
    return listGroupsOf(tx, userId);
  });
}

/** The lists stay, the database only takes them out of the group. */
export function deleteGroup(db: Database, userId: string, id: string): Group[] {
  return db.transaction((tx) => {
    requireGroup(tx, userId, id);
    tx.delete(listGroups).where(own(userId, id)).run();
    return listGroupsOf(tx, userId);
  });
}
