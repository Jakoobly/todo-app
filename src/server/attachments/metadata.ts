import { type ImageType, imageTypeOf } from '../../shared/attachments.ts';

// Photos carry the place, the time and the device in blocks next to the picture itself. These
// functions copy only the blocks that are needed to show the picture. The picture stays unchanged.

class DamagedImage extends Error {
  override name = 'DamagedImage';
}

const ascii = (bytes: Buffer, start: number, end: number) => bytes.toString('latin1', start, end);

/** Returns the picture without anything else, or undefined for other and damaged files. */
export function cleanImage(bytes: Buffer): { type: ImageType; bytes: Buffer } | undefined {
  const type = imageTypeOf(bytes);
  try {
    if (type === 'image/jpeg') return { type, bytes: cleanJpeg(bytes) };
    if (type === 'image/png') return { type, bytes: cleanPng(bytes) };
    if (type === 'image/webp') return { type, bytes: cleanWebp(bytes) };
    return undefined;
  } catch (error) {
    // Reading past the end means that a length in the file is wrong.
    if (error instanceof DamagedImage || error instanceof RangeError) return undefined;
    throw error;
  }
}

const startOfImage = Buffer.from([0xff, 0xd8]);
const endOfImage = Buffer.from([0xff, 0xd9]);

function cleanJpeg(bytes: Buffer): Buffer {
  const kept: Buffer[] = [];
  let orientation = 1;
  let hasPicture = false;
  let position = 2;
  while (position < bytes.length) {
    if (bytes[position] !== 0xff) throw new DamagedImage();
    const marker = bytes.readUInt8(position + 1);
    if (marker === 0xff) {
      // Any number of these may stand before a marker.
      position += 1;
      continue;
    }
    // Whatever follows the end is not part of the picture, for example a second one or a video.
    if (marker === 0xd9) break;
    const length = bytes.readUInt16BE(position + 2);
    let end = position + 2 + length;
    if (length < 2 || end > bytes.length) throw new DamagedImage();
    const content = bytes.subarray(position + 4, end);
    if (marker === 0xe1) orientation = orientationIn(content) ?? orientation;
    if (marker === 0xda) {
      hasPicture = true;
      end = endOfScan(bytes, end);
    }
    if (isNeeded(marker, content)) kept.push(bytes.subarray(position, end));
    position = end;
  }
  if (!hasPicture) throw new DamagedImage();
  const turned = orientation > 1 ? [exifWith(orientation)] : [];
  return Buffer.concat([startOfImage, ...turned, ...kept, endOfImage]);
}

/** Compressed data goes on until a marker that is neither an escaped 0xFF nor a restart. */
function endOfScan(bytes: Buffer, start: number): number {
  let position = bytes.indexOf(0xff, start);
  while (position !== -1 && position + 1 < bytes.length) {
    const next = bytes.readUInt8(position + 1);
    if (next !== 0 && (next < 0xd0 || next > 0xd7) && next !== 0xff) return position;
    position = bytes.indexOf(0xff, position + 1);
  }
  return bytes.length;
}

/** Everything but comments and application data. Of the latter, only what affects the colors. */
function isNeeded(marker: number, content: Buffer): boolean {
  if (marker === 0xfe) return false;
  if (marker < 0xe0 || marker > 0xef) return true;
  const name = ascii(content, 0, 12);
  return (
    (marker === 0xe0 && name.startsWith('JFIF\0')) ||
    (marker === 0xe2 && name === 'ICC_PROFILE\0') ||
    (marker === 0xee && name.startsWith('Adobe'))
  );
}

/** Which way is up. Without it, photos from phones would lie on their side. */
function orientationIn(content: Buffer): number | undefined {
  if (ascii(content, 0, 6) !== 'Exif\0\0') return undefined;
  const tiff = content.subarray(6);
  const little = ascii(tiff, 0, 2) === 'II';
  const short = (at: number) => (little ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at));
  const long = (at: number) => (little ? tiff.readUInt32LE(at) : tiff.readUInt32BE(at));
  try {
    const directory = long(4);
    for (let index = 0; index < short(directory); index += 1) {
      const entry = directory + 2 + index * 12;
      if (short(entry) === 0x0112) {
        const value = short(entry + 8);
        return value >= 1 && value <= 8 ? value : undefined;
      }
    }
  } catch (error) {
    // Damaged extra data is no reason to refuse the picture.
    if (!(error instanceof RangeError)) throw error;
  }
  return undefined;
}

/** The smallest block that says nothing but the orientation. */
const exifWith = (orientation: number) =>
  Buffer.concat([
    Buffer.from([0xff, 0xe1, 0, 34]),
    Buffer.from('Exif\0\0MM\0*', 'latin1'),
    // Offset of the directory, one entry: tag 0x0112, type "short", one value, nothing after it.
    Buffer.from([0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, orientation, 0, 0, 0, 0, 0, 0]),
  ]);

const pngChunks = new Set(
  'IHDR PLTE IDAT IEND tRNS gAMA cHRM sRGB iCCP cICP sBIT bKGD acTL fcTL fdAT'.split(' '),
);

function cleanPng(bytes: Buffer): Buffer {
  const kept = [bytes.subarray(0, 8)];
  let position = 8;
  while (position < bytes.length) {
    const name = ascii(bytes, position + 4, position + 8);
    // Length, name and checksum take 12 bytes.
    const end = position + 12 + bytes.readUInt32BE(position);
    if (end > bytes.length || (position === 8 && name !== 'IHDR')) throw new DamagedImage();
    if (pngChunks.has(name)) kept.push(bytes.subarray(position, end));
    if (name === 'IEND') return Buffer.concat(kept);
    position = end;
  }
  throw new DamagedImage();
}

const webpChunks = new Set(['VP8 ', 'VP8L', 'VP8X', 'ALPH', 'ANIM', 'ANMF', 'ICCP']);
/** Bits in the header that announce EXIF and XMP. */
const webpMetadata = 0x08 | 0x04;

function cleanWebp(bytes: Buffer): Buffer {
  const end = 8 + bytes.readUInt32LE(4);
  if (end > bytes.length) throw new DamagedImage();
  const kept: Buffer[] = [];
  let position = 12;
  while (position < end) {
    const name = ascii(bytes, position, position + 4);
    const length = bytes.readUInt32LE(position + 4);
    // Chunks are padded to an even length.
    const next = position + 8 + length + (length % 2);
    if (position + 8 + length > end) throw new DamagedImage();
    if (webpChunks.has(name)) {
      const chunk = Buffer.from(bytes.subarray(position, next));
      if (name === 'VP8X') chunk.writeUInt8(chunk.readUInt8(8) & ~webpMetadata, 8);
      kept.push(chunk);
    }
    position = next;
  }
  if (kept.length === 0) throw new DamagedImage();
  const content = Buffer.concat([Buffer.from('WEBP'), ...kept]);
  const header = Buffer.from('RIFF\0\0\0\0');
  header.writeUInt32LE(content.length, 4);
  return Buffer.concat([header, content]);
}
