import { and, asc, eq, sql } from 'drizzle-orm';
import type { Database, Transaction } from '../db/database.ts';
import { sections } from '../db/schema.ts';
import { record } from '../history/history.ts';
import { Problem } from '../problem.ts';
import { requireRole } from './lists.ts';

type Connection = Database | Transaction;

const maxSections = 100;
const gone = 'Diesen Abschnitt gibt es nicht mehr';

export const sectionIds = (db: Connection, listId: string): string[] =>
  db
    .select({ id: sections.id })
    .from(sections)
    .where(eq(sections.listId, listId))
    .orderBy(asc(sections.position), asc(sections.createdAt), asc(sections.id))
    .all()
    .map(({ id }) => id);

export function requireSection(db: Connection, listId: string, id: string) {
  const section = db
    .select()
    .from(sections)
    .where(and(eq(sections.id, id), eq(sections.listId, listId)))
    .get();
  if (!section) throw new Problem(404, gone);
  return section;
}

export function createSection(db: Database, userId: string, listId: string, name: string) {
  db.transaction((tx) => {
    requireRole(tx, userId, listId, 'edit');
    if (sectionIds(tx, listId).length >= maxSections) {
      throw new Problem(409, `Mehr als ${maxSections} Abschnitte gehen nicht`);
    }
    const position = sql`(select coalesce(max(position), 0) + 1 from sections where list_id = ${listId})`;
    tx.insert(sections).values({ listId, name, position }).run();
    record(tx, {
      kind: 'section.created',
      listId,
      actorId: userId,
      changes: [{ field: 'name', from: '', to: name }],
    });
  });
}

export function renameSection(
  db: Database,
  userId: string,
  { listId, id }: { listId: string; id: string },
  name: string,
) {
  db.transaction((tx) => {
    requireRole(tx, userId, listId, 'edit');
    const before = requireSection(tx, listId, id);
    if (before.name === name) return;
    tx.update(sections).set({ name }).where(eq(sections.id, id)).run();
    record(tx, {
      kind: 'section.renamed',
      listId,
      actorId: userId,
      changes: [{ field: 'name', from: before.name, to: name }],
    });
  });
}

/** The tasks stay in the list, the database only takes them out of the section. */
export function deleteSection(
  db: Database,
  userId: string,
  { listId, id }: { listId: string; id: string },
) {
  db.transaction((tx) => {
    requireRole(tx, userId, listId, 'edit');
    const { name } = requireSection(tx, listId, id);
    tx.delete(sections).where(eq(sections.id, id)).run();
    record(tx, {
      kind: 'section.deleted',
      listId,
      actorId: userId,
      changes: [{ field: 'name', from: name, to: '' }],
    });
  });
}
