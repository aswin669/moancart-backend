import crypto from 'crypto';

import type {
  IMediaStorageService,
  UploadedMediaResult,
} from '../domain/services/IMediaStorageService';
import { AppError } from '../utils/errors';
import { imageExtension, videoExtension } from '../utils/mediaType';

const FOLDER = 'moancart';

export class CloudinaryMediaStorageService implements IMediaStorageService {
  constructor(
    private readonly account: { cloudName: string; apiKey: string; apiSecret: string },
  ) {}

  async uploadImage(buffer: Buffer): Promise<UploadedMediaResult> {
    const url = await this.upload('image', buffer, imageExtension(buffer));
    // Cloudinary then sends each browser the smallest format it understands.
    return { url: url.replace('/upload/', '/upload/f_auto,q_auto/'), size: buffer.length };
  }

  async uploadVideo(buffer: Buffer): Promise<UploadedMediaResult> {
    const url = await this.upload('video', buffer, videoExtension(buffer));
    return { url, size: buffer.length };
  }

  private async upload(
    type: 'image' | 'video',
    buffer: Buffer,
    extension: string,
  ): Promise<string> {
    const { cloudName, apiKey, apiSecret } = this.account;
    const timestamp = String(Math.floor(Date.now() / 1000));
    const signature = crypto
      .createHash('sha1')
      .update(`folder=${FOLDER}&timestamp=${timestamp}${apiSecret}`)
      .digest('hex');

    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(buffer)]), `upload.${extension}`);
    form.append('folder', FOLDER);
    form.append('timestamp', timestamp);
    form.append('api_key', apiKey);
    form.append('signature', signature);

    let reason: string;
    try {
      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${type}/upload`,
        { method: 'POST', body: form, signal: AbortSignal.timeout(120_000) },
      );
      const json = (await res.json()) as {
        secure_url?: string;
        error?: { message?: string };
      };
      if (res.ok && json.secure_url) return json.secure_url;
      reason = json.error?.message ?? `status ${res.status}`;
    } catch (err) {
      reason = (err as Error).message;
    }
    throw new AppError(
      `Cloudinary did not take the file (${reason}). Please try again.`,
      502,
      'UPLOAD_FAILED',
    );
  }
}
