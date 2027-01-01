import { z } from 'zod';

export const saveCommentSchema = z.object({ text: z.string().trim().min(1).max(2000) });

export const newCommentSchema = saveCommentSchema.extend({
  /** Chosen by the device, so that sending the same comment again does not create a second one. */
  id: z.uuid().optional(),
});
export type NewComment = z.input<typeof newCommentSchema>;

export const commentSchema = z.object({
  id: z.string(),
  text: z.string(),
  /** Null once the account of the author is deleted. */
  author: z.object({ id: z.string(), name: z.string() }).nullable(),
  createdAt: z.iso.datetime(),
  /** The author changed the text after sending it. */
  edited: z.boolean(),
});
export type Comment = z.infer<typeof commentSchema>;

/** The oldest first. */
export const commentsSchema = z.array(commentSchema);
