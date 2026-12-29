export interface UploadedMediaResult {
  url: string;
  size: number;
}

export interface IMediaStorageService {
  /** Refuses anything that is not a JPEG, PNG or WebP picture. */
  uploadImage(buffer: Buffer): Promise<UploadedMediaResult>;
  /** Refuses anything that is not an MP4 or WebM video. */
  uploadVideo(buffer: Buffer): Promise<UploadedMediaResult>;
}
