import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { check, index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const id = () =>
  text()
    .primaryKey()
    .$defaultFn(() => randomUUID());

/** Points in time are stored in UTC, as milliseconds since 1970. */
const instant = () => integer({ mode: 'timestamp_ms' });

const createdAt = () =>
  instant()
    .notNull()
    .$defaultFn(() => new Date());

const updatedAt = () =>
  instant()
    .notNull()
    .$defaultFn(() => new Date())
    .$onUpdateFn(() => new Date());

/** Column names follow the core schema of Better Auth, which takes over this table in S1-08. */
export const users = sqliteTable('users', {
  id: id(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: integer({ mode: 'boolean' }).notNull().default(false),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const lists = sqliteTable(
  'lists',
  {
    id: id(),
    ownerId: text()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('lists_owner_id_idx').on(table.ownerId)],
);

export const tasks = sqliteTable(
  'tasks',
  {
    id: id(),
    listId: text()
      .notNull()
      .references(() => lists.id, { onDelete: 'cascade' }),
    title: text().notNull(),
    /** Local calendar date "YYYY-MM-DD", see src/shared/due.ts. */
    dueDate: text(),
    /** Local wall-clock time "HH:MM"; null means the whole day. */
    dueTime: text(),
    /** IANA name such as "Europe/Berlin". */
    dueTimeZone: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('tasks_list_id_idx').on(table.listId),
    check(
      'tasks_due_complete',
      sql`(${table.dueDate} is null and ${table.dueTime} is null and ${table.dueTimeZone} is null) or (${table.dueDate} is not null and ${table.dueTimeZone} is not null)`,
    ),
  ],
);
