import { z } from 'zod';

export const saveListSchema = z.object({ name: z.string().trim().min(1).max(80) });

export const listSchema = z.object({ id: z.string(), name: z.string() });
export type List = z.infer<typeof listSchema>;

/** In the order chosen by the person. */
export const listsSchema = z.array(listSchema);

export const orderSchema = z.object({ ids: z.array(z.string().max(64)).max(1000) });
