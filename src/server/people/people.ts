import { and, asc, eq, gt, isNull, lte } from 'drizzle-orm';
import type { Invitation, Person } from '../../shared/people.ts';
import type { Database } from '../db/database.ts';
import { accounts, links, sessions, twoFactors, users } from '../db/schema.ts';

const keepFor = 30 * 24 * 60 * 60_000;

const isActive = isNull(users.removedAt);

export const listPeople = (db: Database): Person[] =>
  db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role })
    .from(users)
    .where(isActive)
    .orderBy(asc(users.name))
    .all();

export const findPerson = (db: Database, id: string) =>
  db
    .select()
    .from(users)
    .where(and(eq(users.id, id), isActive))
    .get();

export const listOpenInvitations = (db: Database): Invitation[] =>
  db
    .select()
    .from(links)
    .where(
      and(
        eq(links.kind, 'invitation'),
        isNull(links.usedAt),
        isNull(links.revokedAt),
        gt(links.expiresAt, new Date()),
      ),
    )
    .orderBy(asc(links.createdAt))
    .all()
    .map(({ id, label, expiresAt }) => ({ id, label, expiresAt: expiresAt.toISOString() }));

/** Ends every way in at once. Lists stay for 30 days in case the removal was a mistake. */
export function removePerson(db: Database, id: string) {
  db.transaction((tx) => {
    tx.delete(sessions).where(eq(sessions.userId, id)).run();
    tx.delete(accounts).where(eq(accounts.userId, id)).run();
    tx.delete(twoFactors).where(eq(twoFactors.userId, id)).run();
    tx.delete(links).where(eq(links.userId, id)).run();
    tx.update(users)
      // Frees the address for a new invitation. The ending ".invalid" can never exist.
      .set({ removedAt: new Date(), email: `${id}@removed.invalid`, twoFactorEnabled: false })
      .where(eq(users.id, id))
      .run();
  });
}

/** Deletes people 30 days after their removal, together with everything that belongs to them. */
export const deleteRemovedPeople = (db: Database, now = new Date()): number =>
  db
    .delete(users)
    .where(lte(users.removedAt, new Date(now.getTime() - keepFor)))
    .run().changes;

/** Used and expired links are kept for 30 days to explain why they no longer work. */
export const deleteOldLinks = (db: Database, now = new Date()): number =>
  db
    .delete(links)
    .where(lte(links.expiresAt, new Date(now.getTime() - keepFor)))
    .run().changes;
