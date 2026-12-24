import { z } from 'zod';

export const saveListSchema = z.object({ name: z.string().trim().min(1).max(80) });

/** What a list can be shared for. */
export const shareRoleSchema = z.enum(['view', 'edit']);
export type ShareRole = z.infer<typeof shareRoleSchema>;

const roleSchema = z.enum(['owner', 'edit', 'view']);
export type ListRole = z.infer<typeof roleSchema>;

const memberSchema = z.object({ id: z.string(), name: z.string(), role: roleSchema });
export type Member = z.infer<typeof memberSchema>;

export const listSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** What the signed-in person may do. */
  role: roleSchema,
  /** The owner first, then by the time of joining. More than one means that the list is shared. */
  members: z.array(memberSchema),
});
export type List = z.infer<typeof listSchema>;

/** In the order chosen by the person. */
export const listsSchema = z.array(listSchema);

export const orderSchema = z.object({ ids: z.array(z.string().max(64)).max(1000) });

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
