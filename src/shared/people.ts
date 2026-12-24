import { z } from 'zod';
import { emailSchema, nameSchema, passwordSchema, roleSchema } from './account.ts';

export const linkKindSchema = z.enum(['invitation', 'password-reset']);

export const tokenSchema = z.string().min(20).max(100);

export const checkLinkSchema = z.object({ token: tokenSchema });
export const linkInfoSchema = z.object({
  kind: linkKindSchema,
  /** Name of the person whose password is reset. */
  name: z.string().nullable(),
});

export const acceptInvitationSchema = z.object({
  token: tokenSchema,
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
});
export const resetPasswordSchema = z.object({ token: tokenSchema, password: passwordSchema });

export const createInvitationSchema = z.object({ label: z.string().trim().max(80) });
/** The link is shown once. Only a hash of it is stored. */
export const createdLinkSchema = z.object({ url: z.url(), expiresAt: z.iso.datetime() });
export type CreatedLink = z.infer<typeof createdLinkSchema>;

const personSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: roleSchema,
});
export type Person = z.infer<typeof personSchema>;

const invitationSchema = z.object({
  id: z.string(),
  label: z.string(),
  expiresAt: z.iso.datetime(),
});
export type Invitation = z.infer<typeof invitationSchema>;

export const peopleSchema = z.object({
  people: z.array(personSchema),
  invitations: z.array(invitationSchema),
});

/** What members may know about each other: enough to share a list, nothing more. */
export const contactsSchema = z.array(z.object({ id: z.string(), name: z.string() }));
export type Contact = z.infer<typeof contactsSchema>[number];
