import { z } from 'zod';

const nameSchema = z.string().trim().min(1).max(80);
const idSchema = z.string().max(64);

/** Lists, groups and sections consist of a name and what is put into them. */
export const saveListSchema = z.object({ name: nameSchema });

/** What a list can be shared for. */
export const shareRoleSchema = z.enum(['view', 'edit']);
export type ShareRole = z.infer<typeof shareRoleSchema>;

const roleSchema = z.enum(['owner', 'edit', 'view']);
export type ListRole = z.infer<typeof roleSchema>;

const memberSchema = z.object({ id: z.string(), name: z.string(), role: roleSchema });
export type Member = z.infer<typeof memberSchema>;

const headingSchema = z.object({ id: z.string(), name: z.string() });
/** Holds lists or tasks together. */
export type Heading = z.infer<typeof headingSchema>;

export const listSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Where the signed-in person sorted it in. */
  groupId: z.string().nullable(),
  /** In their order, the same for everyone. */
  sections: z.array(headingSchema),
  /** What the signed-in person may do. */
  role: roleSchema,
  /** The owner first, then by the time of joining. More than one means that the list is shared. */
  members: z.array(memberSchema),
});
export type List = z.infer<typeof listSchema>;

/** In the order chosen by the person. */
export const listsSchema = z.array(listSchema);

/** The groups of the signed-in person, in their order. */
export const groupSchema = headingSchema.extend({ collapsed: z.boolean() });
export const groupsSchema = z.array(groupSchema);
export type Group = z.infer<typeof groupSchema>;
export const changeGroupSchema = z.object({ name: nameSchema, collapsed: z.boolean() }).partial();
export const chooseGroupSchema = z.object({ groupId: idSchema.nullable() });

/** Order of lists or tasks and, if sent, of their headings and what stands below each of them. */
export const orderSchema = z.object({
  ids: z.array(idSchema).max(1000),
  headings: z.array(idSchema).max(200).default([]),
  under: z.record(idSchema, idSchema.nullable()).default({}),
});
export type Order = z.input<typeof orderSchema>;

/** Subtasks have no headings. */
export const orderSubtasksSchema = orderSchema.pick({ ids: true });

export const addMemberSchema = z.object({ userId: z.string().max(64), role: shareRoleSchema });
export const changeRoleSchema = z.object({ role: shareRoleSchema });

/** The open link of a list. The address itself is only shown when it is created. */
export const shareLinkSchema = z
  .object({ role: shareRoleSchema, createdAt: z.iso.datetime() })
  .nullable();
export const createdShareLinkSchema = z.object({ url: z.url() });

/** What the link shows before the person joins. */
export const sharePreviewSchema = z.object({
  listId: z.string(),
  name: z.string(),
  ownerName: z.string(),
  role: shareRoleSchema,
  /** The person already sees this list. */
  joined: z.boolean(),
});
export const joinedSchema = z.object({ listId: z.string() });
