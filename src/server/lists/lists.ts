import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import type { List } from '../../shared/lists.ts';
import type { Database, Transaction } from '../db/database.ts';
import { lists } from '../db/schema.ts';

/** Includes lists in the trash. */
export const ownedBy = (userId: string) => eq(lists.ownerId, userId);

/** The one rule for who may see a list. Everything that touches lists or tasks builds on it. */
export const accessibleTo = (userId: string) => and(ownedBy(userId), isNull(lists.deletedAt));

const columns = { id: lists.id, name: lists.name };

/** Undefined for unknown and foreign lists alike, so that nobody learns which ids exist. */
export const findList = (
  db: Database | Transaction,
  userId: string,
  listId: string,
): List | undefined =>
  db
    .select(columns)
    .from(lists)
    .where(and(eq(lists.id, listId), accessibleTo(userId)))
    .get();

export const listLists = (db: Database | Transaction, userId: string): List[] =>
  db
    .select(columns)
    .from(lists)
    .where(accessibleTo(userId))
    .orderBy(asc(lists.position), asc(lists.createdAt), asc(lists.id))
    .all();

/** New lists go to the end. */
export const createList = (db: Database, userId: string, name: string): List =>
  db
    .insert(lists)
    .values({
      ownerId: userId,
      name,
      position: sql`(select coalesce(max(position), 0) + 1 from lists where owner_id = ${userId})`,
    })
    .returning(columns)
    .get();

export const renameList = (db: Database, userId: string, listId: string, name: string) =>
  db
    .update(lists)
    .set({ name })
    .where(and(eq(lists.id, listId), accessibleTo(userId)))
    .returning(columns)
    .get();

/** Moves the list with all its tasks to the trash. */
export const trashList = (db: Database, userId: string, listId: string): boolean =>
  db
    .update(lists)
    .set({ deletedAt: new Date() })
    .where(and(eq(lists.id, listId), accessibleTo(userId)))
    .run().changes > 0;

/**
 * Puts the lists into the given order. Lists that are missing, for example because another device
 * just added them, follow at the end. Returns false if any list does not belong to the person.
 */
export function orderLists(db: Database, userId: string, ids: string[]): boolean {
  return db.transaction((tx) => {
    const current = listLists(tx, userId).map(({ id }) => id);
    const known = new Set(current);
    if (!ids.every((id) => known.has(id))) return false;
    [...new Set([...ids, ...current])].forEach((id, position) => {
      tx.update(lists).set({ position }).where(eq(lists.id, id)).run();
    });
    return true;
  });
}
