/*
 * Purpose: File upload middleware with MIME, extension, and bounded size validation.
 */

import path from 'path';
import multer from 'multer';
import type { FileFilterCallback } from 'multer';
import { AppError } from './errorHandler.middleware';

const memoryStorage = multer.memoryStorage();

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp', '.mp4', '.mov', '.webm', '.zip']);
const ALLOWED_MIMES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/quicktime',
  'video/webm',
  'application/zip',
  'application/x-zip-compressed'
]);

function fileFilter(_req: Express.Request, file: Express.Multer.File, callback: FileFilterCallback): void {
  const ext = path.extname(file.originalname || '').toLowerCase();
  if (!ALLOWED_MIMES.has(file.mimetype) || (ext && !ALLOWED_EXTENSIONS.has(ext))) {
    callback(new AppError('Unsupported file type. Allowed: PDF, PNG, JPG, WEBP, MP4, MOV, WEBM, ZIP', 400, 'INVALID_FILE_TYPE'));
    return;
  }
  callback(null, true);
}

export const upload = multer({
  storage: memoryStorage,
  fileFilter,
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB per file cap to prevent memory exhaustion
    files: 4
  }
});

export function uploadSingle(fieldName: string) {
  return upload.single(fieldName);
}

export function uploadMultiple(fieldName: string, maxCount: number) {
  return upload.array(fieldName, maxCount);
}

export function uploadMixed() {
  return upload.fields([
    { name: 'pdf', maxCount: 1 },
    { name: 'video', maxCount: 1 },
    { name: 'code', maxCount: 1 },
    { name: 'image', maxCount: 1 }
  ]);
}
