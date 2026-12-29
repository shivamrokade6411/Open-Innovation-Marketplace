"use strict";
/*
 * Purpose: Cloudinary upload and asset management helpers with configuration guards.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadFile = uploadFile;
exports.uploadPDF = uploadPDF;
exports.uploadVideo = uploadVideo;
exports.uploadImage = uploadImage;
exports.deleteFile = deleteFile;
exports.generateSignedUrl = generateSignedUrl;
const cloudinary_1 = require("../config/cloudinary");
const errorHandler_middleware_1 = require("../middleware/errorHandler.middleware");
function assertConfigured() {
    if (!(0, cloudinary_1.isCloudinaryConfigured)()) {
        throw new errorHandler_middleware_1.AppError('File uploads are currently unavailable because Cloudinary credentials are not configured on the server.', 503, 'STORAGE_NOT_CONFIGURED');
    }
    return (0, cloudinary_1.getCloudinary)();
}
async function uploadFile(buffer, options = {}) {
    const client = assertConfigured();
    return await new Promise((resolve, reject) => {
        const stream = client.uploader.upload_stream({
            folder: options.folder ?? 'open-innovation-marketplace',
            public_id: options.publicId,
            resource_type: options.resourceType ?? 'auto',
            transformation: options.transformation
        }, (error, result) => {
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
        });
        stream.end(buffer);
    });
}
async function uploadPDF(buffer, filename) {
    const result = await uploadFile(buffer, {
        folder: 'open-innovation-marketplace/pdfs',
        publicId: filename,
        resourceType: 'raw'
    });
    return result.secure_url;
}
async function uploadVideo(buffer, filename) {
    const result = await uploadFile(buffer, {
        folder: 'open-innovation-marketplace/videos',
        publicId: filename,
        resourceType: 'video'
    });
    return result.secure_url;
}
async function uploadImage(buffer, filename) {
    const result = await uploadFile(buffer, {
        folder: 'open-innovation-marketplace/images',
        publicId: filename,
        resourceType: 'image',
        transformation: [{ quality: 'auto' }, { fetch_format: 'auto' }]
    });
    return result.secure_url;
}
async function deleteFile(publicId) {
    const client = assertConfigured();
    await client.uploader.destroy(publicId, { invalidate: true });
}
function generateSignedUrl(publicId, expiry) {
    const client = assertConfigured();
    return client.url(publicId, { sign_url: true, type: 'authenticated', expires_at: expiry });
}
