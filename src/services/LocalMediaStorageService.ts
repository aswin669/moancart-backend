import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

import type {
  IMediaStorageService,
  UploadedMediaResult,
} from '../domain/services/IMediaStorageService';
import { imageExtension, videoExtension } from '../utils/mediaType';

/** Keeps uploads on this server's disk. Used when Cloudinary is not set up. */
export class LocalMediaStorageService implements IMediaStorageService {
  constructor(
    private readonly uploadDir: string,
    private readonly publicBaseUrl: string,
  ) {}

  async uploadImage(buffer: Buffer): Promise<UploadedMediaResult> {
    return this.save(buffer, imageExtension(buffer));
  }

  async uploadVideo(buffer: Buffer): Promise<UploadedMediaResult> {
    return this.save(buffer, videoExtension(buffer));
  }

  private async save(buffer: Buffer, extension: string): Promise<UploadedMediaResult> {
    const filename = `${crypto.randomUUID()}.${extension}`;
    await fs.writeFile(path.join(this.uploadDir, filename), buffer);
    return { url: `${this.publicBaseUrl}/uploads/${filename}`, size: buffer.length };
  }
}
