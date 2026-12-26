import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import {
  type AnySQLiteColumn,
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/sqlite-core';
import type { IconName } from '../../shared/icons.ts';
import type { Change, HistoryKind } from '../../shared/history.ts';
import type { Repeat } from '../../shared/repeat.ts';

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

/** Better Auth manages this table and the four after `users`; the property names are its own. */
export const users = sqliteTable('users', {
  id: id(),
  name: text().notNull(),
  email: text().notNull().unique(),
  emailVerified: integer({ mode: 'boolean' }).notNull().default(false),
  /** Required by Better Auth, never filled. */
  image: text(),
  /** Set only by the server. There is exactly one administrator. */
  role: text({ enum: ['admin', 'member'] })
    .notNull()
    .default('member'),
  twoFactorEnabled: integer({ mode: 'boolean' }).notNull().default(false),
  /** Set when the administrator removes the person. The data is deleted 30 days later. */
  removedAt: instant(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

const userId = () =>
  text()
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' });

export const sessions = sqliteTable(
  'sessions',
  {
    id: id(),
    userId: userId(),
    token: text().notNull().unique(),
    expiresAt: instant().notNull(),
    /** Required by Better Auth but always empty, see auth.ts. */
    ipAddress: text(),
    userAgent: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('sessions_user_id_idx').on(table.userId)],
);

/** Holds the password hash. The token columns stay empty while only passwords are used. */
export const accounts = sqliteTable(
  'accounts',
  {
    id: id(),
    userId: userId(),
    accountId: text().notNull(),
    providerId: text().notNull(),
    accessToken: text(),
    refreshToken: text(),
    idToken: text(),
    accessTokenExpiresAt: instant(),
    refreshTokenExpiresAt: instant(),
    scope: text(),
    password: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [index('accounts_user_id_idx').on(table.userId)],
);

export const verifications = sqliteTable('verifications', {
  id: id(),
  identifier: text().notNull().unique(),
  value: text().notNull(),
  expiresAt: instant().notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Secret and backup codes are encrypted with the auth secret. */
export const twoFactors = sqliteTable(
  'two_factors',
  {
    id: id(),
    userId: userId(),
    secret: text().notNull(),
    backupCodes: text().notNull(),
    verified: integer({ mode: 'boolean' }).notNull().default(true),
    failedVerificationCount: integer().notNull().default(0),
    lockedUntil: instant(),
  },
  (table) => [
    index('two_factors_user_id_idx').on(table.userId),
    index('two_factors_secret_idx').on(table.secret),
  ],
);

/** Links for joining and for a new password. Whoever has the link may use it exactly once. */
export const links = sqliteTable('links', {
  id: id(),
  kind: text({ enum: ['invitation', 'password-reset'] }).notNull(),
  /** SHA-256 of the token, so a leaked database contains no usable links. */
  tokenHash: text().notNull().unique(),
  /** Note of the administrator about who the invitation is for. */
  label: text().notNull().default(''),
  /** Only for password resets. */
  userId: text().references(() => users.id, { onDelete: 'cascade' }),
  expiresAt: instant().notNull(),
  usedAt: instant(),
  revokedAt: instant(),
  createdAt: createdAt(),
});

/** Groups of lists. They belong to one person and are invisible to everyone else. */
export const listGroups = sqliteTable(
  'list_groups',
  {
    id: id(),
    userId: userId(),
    name: text().notNull(),
    position: integer().notNull().default(0),
    collapsed: integer({ mode: 'boolean' }).notNull().default(false),
    createdAt: createdAt(),
  },
  (table) => [index('list_groups_user_id_idx').on(table.userId)],
);

export const lists = sqliteTable(
  'lists',
  {
    id: id(),
    ownerId: text()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    /** Order in the owner's overview, smallest first. */
    position: integer().notNull().default(0),
    /** Group in the owner's overview. */
    groupId: text().references(() => listGroups.id, { onDelete: 'set null' }),
    /** Since when there is at least one member besides the owner. Null for private lists. */
    sharedSince: instant(),
    /** In the trash since. The tasks stay in the list and come back with it. */
    deletedAt: instant(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('lists_owner_id_idx').on(table.ownerId),
    index('lists_group_id_idx').on(table.groupId),
  ],
);

const listId = () =>
  text()
    .notNull()
    .references(() => lists.id, { onDelete: 'cascade' });

/** Everyone a list is shared with. The owner is not in here, see `lists.ownerId`. */
export const listMembers = sqliteTable(
  'list_members',
  {
    listId: listId(),
    userId: userId(),
    role: text({ enum: ['view', 'edit'] }).notNull(),
    /** Order in this person's own overview, smallest first. */
    position: integer().notNull().default(0),
    /** Group in this person's own overview. */
    groupId: text().references(() => listGroups.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.listId, table.userId] }),
    index('list_members_user_id_idx').on(table.userId),
    index('list_members_group_id_idx').on(table.groupId),
  ],
);

/** At most one link per list. It works for everyone with an account until it is revoked. */
export const shareLinks = sqliteTable('share_links', {
  listId: text()
    .primaryKey()
    .references(() => lists.id, { onDelete: 'cascade' }),
  /** SHA-256 of the token, so a leaked database contains no usable links. */
  tokenHash: text().notNull().unique(),
  role: text({ enum: ['view', 'edit'] }).notNull(),
  createdAt: createdAt(),
});

/** Parts of a list, the same for all its members. */
export const sections = sqliteTable(
  'sections',
  {
    id: id(),
    listId: listId(),
    name: text().notNull(),
    position: integer().notNull().default(0),
    createdAt: createdAt(),
  },
  (table) => [index('sections_list_id_idx').on(table.listId)],
);

export const tasks = sqliteTable(
  'tasks',
  {
    id: id(),
    listId: listId(),
    /** The goal that this task is part of. Always in the same list. */
    parentId: text().references((): AnySQLiteColumn => tasks.id, { onDelete: 'cascade' }),
    /** Always in the same list. Subtasks have none, because they appear with their goal. */
    sectionId: text().references(() => sections.id, { onDelete: 'set null' }),
    /** One of `iconNames`. */
    icon: text().$type<IconName>(),
    /** Marked, for everyone in the list. */
    flagged: integer({ mode: 'boolean' }).notNull().default(false),
    /** How many tasks are above it. Never changes, because a task stays with its goal. */
    level: integer().notNull().default(0),
    title: text().notNull(),
    notes: text().notNull().default(''),
    priority: text({ enum: ['none', 'low', 'medium', 'high'] })
      .notNull()
      .default('none'),
    status: text({ enum: ['open', 'in_progress', 'waiting', 'done'] })
      .notNull()
      .default('open'),
    /** What it was before it was completed together with its goal, for when that opens again. */
    statusBefore: text({ enum: ['open', 'in_progress', 'waiting'] }),
    /** At most one person, always someone who takes part in the list. */
    assigneeId: text().references(() => users.id, { onDelete: 'set null' }),
    /** Set exactly while the status is "done". */
    completedAt: instant(),
    /** Free text for information only, never looked up anywhere. */
    place: text().notNull().default(''),
    /** Order inside the list, smallest first. */
    position: integer().notNull().default(0),
    /** Local calendar date "YYYY-MM-DD", see src/shared/due.ts. */
    dueDate: text(),
    /** Local wall-clock time "HH:MM"; null means the whole day. */
    dueTime: text(),
    /** IANA name such as "Europe/Berlin". */
    dueTimeZone: text(),
    /** End of a period, in the same time zone. */
    dueEndDate: text(),
    dueEndTime: text(),
    repeat: text({ mode: 'json' }).$type<Repeat>(),
    /** First date of the rhythm, so that "the 31st" survives February. */
    repeatAnchor: text(),
    /** The finished task that this one follows. Unique, so there is never a second follower. */
    repeatedFromId: text().references((): AnySQLiteColumn => tasks.id, { onDelete: 'set null' }),
    /** In the trash since. */
    deletedAt: instant(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (table) => [
    index('tasks_list_id_idx').on(table.listId),
    index('tasks_section_id_idx').on(table.sectionId),
    index('tasks_parent_id_idx').on(table.parentId),
    index('tasks_assignee_id_idx').on(table.assigneeId),
    uniqueIndex('tasks_repeated_from_id_idx').on(table.repeatedFromId),
    check(
      'tasks_due_complete',
      sql`(${table.dueDate} is null and ${table.dueTime} is null and ${table.dueTimeZone} is null) or (${table.dueDate} is not null and ${table.dueTimeZone} is not null)`,
    ),
    check(
      'tasks_period_complete',
      sql`(${table.dueEndDate} is null and ${table.dueEndTime} is null) or (${table.dueEndDate} is not null and ${table.dueEndTime} is not null and ${table.dueTime} is not null)`,
    ),
  ],
);

const taskId = () =>
  text()
    .notNull()
    .references(() => tasks.id, { onDelete: 'cascade' });

/** Words to find tasks by. They belong to a list, and disappear with the last task that has them. */
export const tags = sqliteTable(
  'tags',
  {
    id: id(),
    listId: listId(),
    name: text().notNull(),
    /** The name in lower case, so that "Einkauf" and "einkauf" are the same tag. */
    key: text().notNull(),
  },
  (table) => [uniqueIndex('tags_list_id_key_idx').on(table.listId, table.key)],
);

export const taskTags = sqliteTable(
  'task_tags',
  {
    taskId: taskId(),
    tagId: text()
      .notNull()
      .references(() => tags.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.taskId, table.tagId] }),
    index('task_tags_tag_id_idx').on(table.tagId),
  ],
);

/** `taskId` can only be completed after `afterId`. Both are in the same list. */
export const taskDependencies = sqliteTable(
  'task_dependencies',
  {
    taskId: taskId(),
    afterId: text()
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.taskId, table.afterId] }),
    index('task_dependencies_after_id_idx').on(table.afterId),
  ],
);

export const comments = sqliteTable(
  'comments',
  {
    id: id(),
    taskId: taskId(),
    /** Null once the account is deleted. The conversation stays readable for the others. */
    authorId: text().references(() => users.id, { onDelete: 'set null' }),
    text: text().notNull(),
    editedAt: instant(),
    createdAt: createdAt(),
  },
  (table) => [
    index('comments_task_id_idx').on(table.taskId),
    index('comments_author_id_idx').on(table.authorId),
  ],
);

/** Pictures and links of a task. The pictures themselves are files named by the id. */
export const attachments = sqliteTable(
  'attachments',
  {
    id: id(),
    taskId: taskId(),
    kind: text({ enum: ['link'] }).notNull(),
    /** Always empty. It belonged to pictures, which the app no longer has. */
    type: text(),
    url: text(),
    title: text().notNull().default(''),
    createdAt: createdAt(),
  },
  (table) => [index('attachments_task_id_idx').on(table.taskId)],
);

/**
 * Who changed what. Triggers in the migration keep entries from being changed or deleted while
 * their list and task exist.
 */
export const events = sqliteTable(
  'events',
  {
    id: integer().primaryKey({ autoIncrement: true }),
    listId: listId(),
    /** The list that a task was moved out of. No reference, because that list may be gone. */
    fromListId: text(),
    taskId: text().references(() => tasks.id, { onDelete: 'cascade' }),
    taskTitle: text(),
    actorId: text().references(() => users.id, { onDelete: 'set null' }),
    kind: text().$type<HistoryKind>().notNull(),
    changes: text({ mode: 'json' }).$type<Change[]>().notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    index('events_list_id_idx').on(table.listId),
    index('events_from_list_id_idx').on(table.fromListId),
    index('events_task_id_idx').on(table.taskId),
    index('events_actor_id_idx').on(table.actorId),
  ],
);
