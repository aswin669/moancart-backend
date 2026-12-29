import { BadRequestError } from './errors';

// Told from the content: a file's name and stated type can be anything.

/** "jpg", "png" or "webp"; anything else is refused. */
export function imageExtension(buffer: Buffer): string {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  if (
    buffer.subarray(0, 4).toString('latin1') === 'RIFF' &&
    buffer.subarray(8, 12).toString('latin1') === 'WEBP'
  ) {
    return 'webp';
  }
  throw new BadRequestError('Please choose a JPG, PNG or WebP picture');
}

/** "mp4" or "webm"; anything else is refused. */
export function videoExtension(buffer: Buffer): string {
  // QuickTime (.mov) has the same mark, but many browsers cannot play it.
  if (
    buffer.subarray(4, 8).toString('latin1') === 'ftyp' &&
    buffer.subarray(8, 12).toString('latin1') !== 'qt  '
  ) {
    return 'mp4';
  }
  if (buffer.subarray(0, 4).equals(Buffer.from('1a45dfa3', 'hex'))) return 'webm';
  throw new BadRequestError('Please choose an MP4 or WebM video');
}
