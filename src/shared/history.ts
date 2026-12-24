import { z } from 'zod';
import { dueSchema } from './due.ts';
import { iconSchema } from './icons.ts';
import { shareRoleSchema } from './lists.ts';
import { repeatSchema } from './repeat.ts';
import { prioritySchema, statusSchema } from './tasks.ts';

export const historyKindSchema = z.enum([
  'list.created',
  'list.renamed',
  'list.deleted',
  'list.restored',
  'list.ordered',
  'section.created',
  'section.renamed',
  'section.deleted',
  'member.added',
  'member.joined',
  'member.role',
  'member.left',
  'member.removed',
  'owner.changed',
  'link.created',
  'link.revoked',
  'task.created',
  'task.changed',
  'task.deleted',
  'task.restored',
  'comment.added',
  'comment.edited',
  'comment.deleted',
  'image.added',
  'image.removed',
  'url.added',
  'url.removed',
]);
export type HistoryKind = z.infer<typeof historyKindSchema>;

const change = <Field extends string, Value extends z.ZodType>(field: Field, value: Value) =>
  z.object({ field: z.literal(field), from: value, to: value });

export const changeSchema = z.discriminatedUnion('field', [
  change('name', z.string()),
  change('title', z.string()),
  change('notes', z.string()),
  change('place', z.string()),
  change('priority', prioritySchema),
  change('status', statusSchema),
  change('due', dueSchema.nullable()),
  change('repeat', repeatSchema.nullable()),
  /** Stored as ids, delivered as names. */
  change('assignee', z.string().nullable()),
  change('member', z.string().nullable()),
  change('role', shareRoleSchema.nullable()),
  /** Titles of the tasks that have to be done first. */
  change('after', z.string()),
  change('icon', iconSchema.nullable()),
  change('flagged', z.boolean()),
  /** Joined with commas. */
  change('tags', z.string()),
  /** Name of the section, empty for none. */
  change('section', z.string()),
  /** How many direct subtasks are done. */
  change('subtasks', z.int()),
  /** Status of the goal above. */
  change('goal', statusSchema),
  /** Without names, because not everyone knows the other list. */
  change('list', z.null()),
]);
export type Change = z.infer<typeof changeSchema>;

const entrySchema = z.object({
  id: z.int(),
  kind: historyKindSchema,
  /** Null once the account is deleted, or if nobody in the list did it. */
  actor: z.string().nullable(),
  /** Title of the task at that time. */
  task: z.string().nullable(),
  changes: z.array(changeSchema),
  createdAt: z.iso.datetime(),
});
export type HistoryEntry = z.infer<typeof entrySchema>;

/** The latest first. */
export const historyPageSchema = z.object({ entries: z.array(entrySchema), hasMore: z.boolean() });
export type HistoryPage = z.infer<typeof historyPageSchema>;
