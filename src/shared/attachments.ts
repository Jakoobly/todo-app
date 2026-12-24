import { z } from 'zod';

export const maxImageBytes = 10 * 1024 * 1024;
/** Previews are made by the browser, at most this many pixels wide and high. */
export const previewSize = 400;
export const maxPreviewBytes = 256 * 1024;
export const maxAttachments = 30;

/** What the server accepts. Phones turn HEIC into JPEG before, see `prepareImage`. */
export const imageTypes = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type ImageType = (typeof imageTypes)[number];

export const newLinkSchema = z.object({
  url: z.url({ protocol: /^https?$/ }).max(2000),
  title: z.string().trim().max(200).default(''),
});
export type NewLink = z.input<typeof newLinkSchema>;

export const attachmentsSchema = z.object({
  images: z.array(z.object({ id: z.string() })),
  links: z.array(z.object({ id: z.string(), url: z.url(), title: z.string() })),
});
export type Attachments = z.infer<typeof attachmentsSchema>;

/** The type according to the first bytes. Name and declared type of a file can be wrong. */
export function imageTypeOf(bytes: Uint8Array): ImageType | 'image/heic' | undefined {
  const text = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (text(0, 8) === '\u0089PNG\r\n\u001a\n') return 'image/png';
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') return 'image/webp';
  if (text(4, 8) === 'ftyp' && /^(hei[cxms]|hev[cxms]|mif1|msf1)$/.test(text(8, 12))) {
    return 'image/heic';
  }
  return undefined;
}
