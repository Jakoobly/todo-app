import { z } from 'zod';
import { dueSchema } from './due.ts';
import { iconSchema } from './icons.ts';
import { repeatSchema } from './repeat.ts';

export const prioritySchema = z.enum(['none', 'low', 'medium', 'high']);
export type Priority = z.infer<typeof prioritySchema>;

/** "done" is the archive. */
export const statusSchema = z.enum(['open', 'in_progress', 'waiting', 'done']);
export type Status = z.infer<typeof statusSchema>;

export const titleSchema = z.string().trim().min(1).max(300);

/** Written with or without "#". */
export const tagSchema = z
  .string()
  .transform((text) =>
    text
      .replace(/^[#\s]+/, '')
      .trim()
      .replaceAll(/\s+/g, ' '),
  )
  .pipe(z.string().min(1).max(30));
export const tagsSchema = z.array(tagSchema);
export const maxTags = 10;

/** Tags with the same key are the same tag. */
export const tagKey = (name: string) => name.normalize('NFC').toLowerCase();

const fields = {
  title: titleSchema,
  notes: z.string().max(10_000),
  priority: prioritySchema,
  place: z.string().trim().max(200),
  due: dueSchema.nullable(),
  repeat: repeatSchema.nullable(),
  /** Who takes care of it. In private lists this is always the owner. */
  assigneeId: z.string().max(64).nullable(),
  /** Part of the list. */
  sectionId: z.string().max(64).nullable(),
  icon: iconSchema.nullable(),
  /** Marked, for everyone in the list. */
  flagged: z.boolean(),
  tags: tagsSchema.max(maxTags),
};

/** A new task needs nothing but a title. */
export const createTaskSchema = z.object({
  ...fields,
  /** Chosen by the device, so that sending the same task again does not create a second one. */
  id: z.uuid().optional(),
  listId: z.string().max(64),
  notes: fields.notes.default(''),
  priority: fields.priority.default('none'),
  place: fields.place.default(''),
  due: fields.due.default(null),
  repeat: fields.repeat.default(null),
  assigneeId: fields.assigneeId.default(null),
  sectionId: fields.sectionId.default(null),
  icon: fields.icon.default(null),
  flagged: fields.flagged.default(false),
  tags: fields.tags.default([]),
  /** Turns the task with this id into a goal. */
  parentId: z.string().max(64).nullable().default(null),
});
export type NewTask = z.input<typeof createTaskSchema>;

/** How many levels of subtasks a goal can have below it. */
export const maxLevel = 3;

/** Only what is sent changes, so two devices can edit different fields of the same task. */
export const updateTaskSchema = z
  .object({
    ...fields,
    status: statusSchema,
    listId: z.string().max(64),
    /** Together with the status "done": also completes everything below that is still open. */
    completeSubtasks: z.literal(true),
    /** The tasks that have to be done before this one, by id. Replaces the ones from before. */
    after: z.array(z.string().max(64)).max(20),
  })
  .partial();
export type TaskChange = z.input<typeof updateTaskSchema>;

export const taskSchema = z.object({
  id: z.string(),
  listId: z.string(),
  ...fields,
  status: statusSchema,
  completedAt: z.iso.datetime().nullable(),
  commentCount: z.int(),
  attachmentCount: z.int(),
  level: z.int(),
  /** Direct subtasks. A task with at least one is a goal. */
  subtasks: z.object({ done: z.int(), total: z.int() }),
  parent: z
    .object({
      id: z.string(),
      title: z.string(),
      status: statusSchema,
      /** All its subtasks are done, and this person may complete it. */
      ready: z.boolean(),
    })
    .nullable(),
  /** What has to be done first. While one of these is open, the task cannot be completed. */
  after: z.array(z.object({ id: z.string(), title: z.string(), done: z.boolean() })),
  /** When the task begins or, without a time, when its day is over. For comparing with "now". */
  dueAt: z.iso.datetime().nullable(),
  /** From here on the task counts as overdue. */
  overdueAt: z.iso.datetime().nullable(),
});
export type Task = z.infer<typeof taskSchema>;

export const tasksSchema = z.array(taskSchema);

/** How many tasks were completed today. */
export const doneTodaySchema = z.object({ count: z.int().min(0) });

export const taskWithSubtasksSchema = z.object({ task: taskSchema, subtasks: tasksSchema });
/** Tasks that another one could wait for. */
export const candidatesSchema = z.array(
  z.object({ id: z.string(), title: z.string(), goal: z.string().nullable() }),
);
export type Candidates = z.infer<typeof candidatesSchema>;
export type TaskWithSubtasks = z.infer<typeof taskWithSubtasksSchema>;

/** Part of a longer list, for the archive and the search. */
export const taskPageSchema = z.object({ tasks: tasksSchema, hasMore: z.boolean() });
export type TaskPage = z.infer<typeof taskPageSchema>;

const deletedAt = z.iso.datetime();
export const trashSchema = z.object({
  lists: z.array(z.object({ id: z.string(), name: z.string(), deletedAt })),
  tasks: z.array(taskSchema.extend({ deletedAt })),
});
export type Trash = z.infer<typeof trashSchema>;
