import { imageTypeOf, maxImageBytes, previewSize } from '../../shared/attachments.ts';

/** Says what is wrong with a file, in words for the person. */
export class UnusableImage extends Error {
  override name = 'UnusableImage';
}

/** Large enough for every screen, and small enough for the memory of older phones. */
const convertedSize = 4000;

/** Draws the picture anew, at most this many pixels wide and high. This also drops metadata. */
async function draw(picture: ImageBitmap, size: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, size / Math.max(picture.width, picture.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(picture.width * scale));
  canvas.height = Math.max(1, Math.round(picture.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new UnusableImage('Dein Browser kann keine Vorschau erstellen.');
  // JPEG knows no transparency and would turn it black.
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(picture, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, 'image/jpeg', quality);
  });
  if (!blob) throw new UnusableImage('Dein Browser kann keine Vorschau erstellen.');
  return blob;
}

/**
 * Checks a file before it is sent and makes its preview. HEIC becomes JPEG on devices that can read
 * it, because most browsers cannot show it.
 */
export async function prepareImage(file: File): Promise<{ image: Blob; preview: Blob }> {
  const type = imageTypeOf(new Uint8Array(await file.slice(0, 16).arrayBuffer()));
  if (!type) throw new UnusableImage('Es gehen nur Bilder im Format JPEG, PNG, WebP und HEIC.');
  if (type !== 'image/heic' && file.size > maxImageBytes) {
    throw new UnusableImage('Das Bild ist größer als 10 MB.');
  }
  const picture = await createImageBitmap(file).catch(() => {
    throw new UnusableImage(
      type === 'image/heic'
        ? 'Dein Gerät kann HEIC nicht umwandeln. Speichere das Foto als JPEG und versuche es noch einmal.'
        : 'Das Bild ist beschädigt.',
    );
  });
  try {
    return {
      image: type === 'image/heic' ? await draw(picture, convertedSize, 0.9) : file,
      preview: await draw(picture, previewSize, 0.75),
    };
  } finally {
    picture.close();
  }
}
