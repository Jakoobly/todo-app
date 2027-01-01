import { z } from 'zod';

export const maxAttachments = 30;

export const newLinkSchema = z.object({
  /** Chosen by the device, so that sending the same link again does not add a second one. */
  id: z.uuid().optional(),
  url: z.url({ protocol: /^https?$/ }).max(2000),
  title: z.string().trim().max(200).default(''),
});
export type NewLink = z.input<typeof newLinkSchema>;

export const attachmentsSchema = z.object({
  links: z.array(z.object({ id: z.string(), url: z.url(), title: z.string() })),
});
export type Attachments = z.infer<typeof attachmentsSchema>;
