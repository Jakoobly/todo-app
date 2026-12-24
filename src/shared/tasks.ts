import { z } from 'zod';
import { dueSchema } from './due.ts';
import { repeatSchema } from './repeat.ts';

export const prioritySchema = z.enum(['none', 'low', 'medium', 'high']);
export type Priority = z.infer<typeof prioritySchema>;

/** "done" is the archive. */
export const statusSchema = z.enum(['open', 'in_progress', 'waiting', 'done']);
export type Status = z.infer<typeof statusSchema>;

export const titleSchema = z.string().trim().min(1).max(300);

const fields = {
  title: titleSchema,
  notes: z.string().max(10_000),
  priority: prioritySchema,
  place: z.string().trim().max(200),
  due: dueSchema.nullable(),
  repeat: repeatSchema.nullable(),
  /** Who takes care of it. In private lists this is always the owner. */
  assigneeId: z.string().max(64).nullable(),
};

/** A new task needs nothing but a title. */
export const createTaskSchema = z.object({
  ...fields,
  listId: z.string().max(64),
  notes: fields.notes.default(''),
  priority: fields.priority.default('none'),
  place: fields.place.default(''),
  due: fields.due.default(null),
  repeat: fields.repeat.default(null),
  assigneeId: fields.assigneeId.default(null),
});
export type NewTask = z.input<typeof createTaskSchema>;

/** Only what is sent changes, so two devices can edit different fields of the same task. */
export const updateTaskSchema = z
  .object({ ...fields, status: statusSchema, listId: z.string().max(64) })
  .partial();
export type TaskChange = z.input<typeof updateTaskSchema>;

export const taskSchema = z.object({
  id: z.string(),
  listId: z.string(),
  ...fields,
  status: statusSchema,
  completedAt: z.iso.datetime().nullable(),
  commentCount: z.int(),
  /** When the task begins or, without a time, when its day is over. For comparing with "now". */
  dueAt: z.iso.datetime().nullable(),
  /** From here on the task counts as overdue. */
  overdueAt: z.iso.datetime().nullable(),
});
export type Task = z.infer<typeof taskSchema>;

export const tasksSchema = z.array(taskSchema);

/** Part of a longer list, for the archive and the search. */
export const taskPageSchema = z.object({ tasks: tasksSchema, hasMore: z.boolean() });
export type TaskPage = z.infer<typeof taskPageSchema>;

const deletedAt = z.iso.datetime();
export const trashSchema = z.object({
  lists: z.array(z.object({ id: z.string(), name: z.string(), deletedAt })),
  tasks: z.array(taskSchema.extend({ deletedAt })),
});
export type Trash = z.infer<typeof trashSchema>;
