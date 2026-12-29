/*
 * Purpose: Cloudinary upload and asset management helpers with configuration guards.
 */

import { getCloudinary, isCloudinaryConfigured } from '../config/cloudinary';
import { AppError } from '../middleware/errorHandler.middleware';

export interface CloudinaryUploadResult {
  public_id: string;
  secure_url: string;
  resource_type: string;
  format?: string;
  bytes?: number;
}

export interface UploadOptions {
  folder?: string;
  publicId?: string;
  resourceType?: 'image' | 'video' | 'raw' | 'auto';
  transformation?: any;
}

function assertConfigured() {
  if (!isCloudinaryConfigured()) {
    throw new AppError(
      'File uploads are currently unavailable because Cloudinary credentials are not configured on the server.',
      503,
      'STORAGE_NOT_CONFIGURED'
    );
  }
  return getCloudinary();
}

export async function uploadFile(buffer: Buffer, options: UploadOptions = {}): Promise<CloudinaryUploadResult> {
  const client = assertConfigured();
  return await new Promise<CloudinaryUploadResult>((resolve, reject) => {
    const stream = client.uploader.upload_stream(
      {
        folder: options.folder ?? 'open-innovation-marketplace',
        public_id: options.publicId,
        resource_type: options.resourceType ?? 'auto',
        transformation: options.transformation
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error('Cloudinary upload failed'));
          return;
        }
        resolve({
          public_id: result.public_id,
          secure_url: result.secure_url,
          resource_type: result.resource_type,
          format: result.format,
          bytes: result.bytes
        });
      }
    );
    stream.end(buffer);
  });
}

export async function uploadPDF(buffer: Buffer, filename: string): Promise<string> {
  const result = await uploadFile(buffer, {
    folder: 'open-innovation-marketplace/pdfs',
    publicId: filename,
    resourceType: 'raw'
  });
  return result.secure_url;
}

export async function uploadVideo(buffer: Buffer, filename: string): Promise<string> {
  const result = await uploadFile(buffer, {
    folder: 'open-innovation-marketplace/videos',
    publicId: filename,
    resourceType: 'video'
  });
  return result.secure_url;
}

export async function uploadImage(buffer: Buffer, filename: string): Promise<string> {
  const result = await uploadFile(buffer, {
    folder: 'open-innovation-marketplace/images',
    publicId: filename,
    resourceType: 'image',
    transformation: [{ quality: 'auto' }, { fetch_format: 'auto' }]
  });
  return result.secure_url;
}

export async function deleteFile(publicId: string): Promise<void> {
  const client = assertConfigured();
  await client.uploader.destroy(publicId, { invalidate: true });
}

export function generateSignedUrl(publicId: string, expiry: number): string {
  const client = assertConfigured();
  return client.url(publicId, { sign_url: true, type: 'authenticated', expires_at: expiry });
}
