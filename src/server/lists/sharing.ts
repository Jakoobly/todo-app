import { randomBytes } from 'node:crypto';
import { and, asc, eq, isNull, ne } from 'drizzle-orm';
import type { z } from 'zod';
import type { sharePreviewSchema, ShareRole } from '../../shared/lists.ts';
import type { Contact } from '../../shared/people.ts';
import type { Database, Transaction } from '../db/database.ts';
import { listMembers, lists, shareLinks, tasks, users } from '../db/schema.ts';
import { record } from '../history/history.ts';
import { hashToken } from '../people/links.ts';
import { Problem } from '../problem.ts';
import { nextPosition, requireRole } from './lists.ts';

type Connection = Database | Transaction;

const noPerson = 'Diese Person gibt es nicht mehr';

/** Everyone else in the app, to choose from when sharing. */
export const listContacts = (db: Database, userId: string): Contact[] =>
  db
    .select({ id: users.id, name: users.name })
    .from(users)
    .where(and(isNull(users.removedAt), ne(users.id, userId)))
    .orderBy(asc(users.name))
    .all();

const isMember = (listId: string, userId: string) =>
  and(eq(listMembers.listId, listId), eq(listMembers.userId, userId));

const findMember = (db: Connection, listId: string, userId: string) =>
  db.select().from(listMembers).where(isMember(listId, userId)).get();

function insertMember(tx: Transaction, listId: string, userId: string, role: ShareRole) {
  tx.insert(listMembers)
    .values({ listId, userId, role, position: nextPosition(userId) })
    .run();
  tx.update(lists)
    .set({ sharedSince: new Date() })
    .where(and(eq(lists.id, listId), isNull(lists.sharedSince)))
    .run();
}

export function addMember(
  db: Database,
  ownerId: string,
  listId: string,
  { userId, role }: { userId: string; role: ShareRole },
) {
  db.transaction((tx) => {
    requireRole(tx, ownerId, listId, 'owner');
    const person = tx
      .select()
      .from(users)
      .where(and(eq(users.id, userId), isNull(users.removedAt)))
      .get();
    if (!person) throw new Problem(404, noPerson);
    if (userId === ownerId || findMember(tx, listId, userId)) {
      throw new Problem(409, 'Diese Person ist schon dabei');
    }
    insertMember(tx, listId, userId, role);
    record(tx, {
      kind: 'member.added',
      listId,
      actorId: ownerId,
      changes: [
        { field: 'member', from: null, to: userId },
        { field: 'role', from: null, to: role },
      ],
    });
  });
}

export function changeRole(
  db: Database,
  ownerId: string,
  listId: string,
  { userId, role }: { userId: string; role: ShareRole },
) {
  db.transaction((tx) => {
    requireRole(tx, ownerId, listId, 'owner');
    const member = findMember(tx, listId, userId);
    if (!member) throw new Problem(404, noPerson);
    if (member.role === role) return;
    tx.update(listMembers).set({ role }).where(isMember(listId, userId)).run();
    record(tx, {
      kind: 'member.role',
      listId,
      actorId: ownerId,
      changes: [
        { field: 'member', from: userId, to: userId },
        { field: 'role', from: member.role, to: role },
      ],
    });
    // Leaving and joining again through the link would otherwise bring the old right back.
    if (role === 'view') deleteLink(tx, listId);
  });
}

/** The owner removes others, everyone else can only leave. */
export function removeMember(db: Database, actorId: string, listId: string, userId: string) {
  db.transaction((tx) => {
    const leaves = actorId === userId;
    const role = requireRole(tx, actorId, listId, leaves ? 'view' : 'owner');
    if (leaves && role === 'owner') {
      throw new Problem(400, 'Die Liste gehört dir. Du kannst sie löschen, aber nicht verlassen.');
    }
    if (!findMember(tx, listId, userId)) throw new Problem(404, noPerson);
    dropMember(tx, listId, userId);
    clearAssignments(tx, listId, userId);
    record(tx, {
      kind: leaves ? 'member.left' : 'member.removed',
      listId,
      actorId,
      changes: [{ field: 'member', from: userId, to: null }],
    });
    // The removed person may still have the link.
    if (!leaves) deleteLink(tx, listId);
  });
}

function dropMember(tx: Transaction, listId: string, userId: string) {
  tx.delete(listMembers).where(isMember(listId, userId)).run();
  const others = tx.select().from(listMembers).where(eq(listMembers.listId, listId)).get();
  if (!others) tx.update(lists).set({ sharedSince: null }).where(eq(lists.id, listId)).run();
}

/** Nobody stays responsible for a task that they can no longer see. */
const clearAssignments = (tx: Transaction, listId: string, userId: string) =>
  tx
    .update(tasks)
    .set({ assigneeId: null })
    .where(and(eq(tasks.listId, listId), eq(tasks.assigneeId, userId)))
    .run();

const deleteLink = (tx: Transaction, listId: string) =>
  tx.delete(shareLinks).where(eq(shareLinks.listId, listId)).run();

export function findShareLink(db: Database, ownerId: string, listId: string) {
  requireRole(db, ownerId, listId, 'owner');
  const link = db.select().from(shareLinks).where(eq(shareLinks.listId, listId)).get();
  return link ? { role: link.role, createdAt: link.createdAt.toISOString() } : null;
}

type NewLink = { listId: string; role: ShareRole; appUrl: string };

/** A new link replaces the earlier one. */
export function createShareLink(db: Database, ownerId: string, { listId, role, appUrl }: NewLink) {
  const token = randomBytes(32).toString('base64url');
  db.transaction((tx) => {
    requireRole(tx, ownerId, listId, 'owner');
    deleteLink(tx, listId);
    tx.insert(shareLinks)
      .values({ listId, role, tokenHash: hashToken(token) })
      .run();
    record(tx, {
      kind: 'link.created',
      listId,
      actorId: ownerId,
      changes: [{ field: 'role', from: null, to: role }],
    });
  });
  // Browsers never send the part after "#", so the token does not end up in any server log.
  return { url: `${appUrl}/teilen#${token}` };
}

export function revokeShareLink(db: Database, ownerId: string, listId: string) {
  db.transaction((tx) => {
    requireRole(tx, ownerId, listId, 'owner');
    if (deleteLink(tx, listId).changes === 0) return;
    record(tx, { kind: 'link.revoked', listId, actorId: ownerId });
  });
}

function findByToken(db: Connection, userId: string, token: string) {
  const found = db
    .select({
      listId: lists.id,
      name: lists.name,
      ownerId: lists.ownerId,
      ownerName: users.name,
      role: shareLinks.role,
    })
    .from(shareLinks)
    .innerJoin(lists, eq(lists.id, shareLinks.listId))
    .innerJoin(users, eq(users.id, lists.ownerId))
    .where(and(eq(shareLinks.tokenHash, hashToken(token)), isNull(lists.deletedAt)))
    .get();
  if (!found) {
    throw new Problem(404, 'Dieser Link gilt nicht mehr. Bitte um einen neuen.');
  }
  const { ownerId, ...preview } = found;
  const joined = ownerId === userId || findMember(db, found.listId, userId) !== undefined;
  return { ...preview, joined };
}

export const previewShareLink = (
  db: Database,
  userId: string,
  token: string,
): z.infer<typeof sharePreviewSchema> => findByToken(db, userId, token);

/** Whoever is already a member keeps the right that the owner gave them. */
export function joinByLink(db: Database, userId: string, token: string) {
  return db.transaction((tx) => {
    const { listId, role, joined } = findByToken(tx, userId, token);
    if (!joined) {
      insertMember(tx, listId, userId, role);
      record(tx, {
        kind: 'member.joined',
        listId,
        actorId: userId,
        changes: [{ field: 'role', from: null, to: role }],
      });
    }
    return { listId };
  });
}

/**
 * Takes a removed person out of all lists. Their shared lists go to the member who can edit and
 * joined first, or else to the first one of all. Private lists stay with the removed account.
 */
export function handOverLists(tx: Transaction, userId: string) {
  const memberships = tx.select().from(listMembers).where(eq(listMembers.userId, userId)).all();
  for (const { listId } of memberships) {
    dropMember(tx, listId, userId);
    clearAssignments(tx, listId, userId);
    record(tx, {
      kind: 'member.removed',
      listId,
      actorId: null,
      changes: [{ field: 'member', from: userId, to: null }],
    });
  }

  const owned = tx.select().from(lists).where(eq(lists.ownerId, userId)).all();
  for (const { id: listId } of owned) {
    const members = tx
      .select()
      .from(listMembers)
      .where(eq(listMembers.listId, listId))
      .orderBy(asc(listMembers.createdAt), asc(listMembers.userId))
      .all();
    const heir = members.find(({ role }) => role === 'edit') ?? members[0];
    deleteLink(tx, listId);
    if (!heir) continue;
    dropMember(tx, listId, heir.userId);
    clearAssignments(tx, listId, userId);
    record(tx, {
      kind: 'owner.changed',
      listId,
      actorId: null,
      changes: [{ field: 'member', from: userId, to: heir.userId }],
    });
    tx.update(lists)
      .set({ ownerId: heir.userId, position: heir.position, groupId: heir.groupId })
      .where(eq(lists.id, listId))
      .run();
  }
}
