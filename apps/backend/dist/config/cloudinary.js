"use strict";
/*
 * Purpose: Lazy Cloudinary configuration for file uploads and assets.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.cloudinary = void 0;
exports.isCloudinaryConfigured = isCloudinaryConfigured;
exports.getCloudinary = getCloudinary;
const cloudinary_1 = require("cloudinary");
Object.defineProperty(exports, "cloudinary", { enumerable: true, get: function () { return cloudinary_1.v2; } });
let configured = false;
function isCloudinaryConfigured() {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim() ?? '';
    const apiKey = process.env.CLOUDINARY_API_KEY?.trim() ?? '';
    const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() ?? '';
    return Boolean(cloudName && apiKey && apiSecret && !cloudName.startsWith('replace-'));
}
function getCloudinary() {
    if (!configured && isCloudinaryConfigured()) {
        cloudinary_1.v2.config({
            cloud_name: process.env.CLOUDINARY_CLOUD_NAME.trim(),
            api_key: process.env.CLOUDINARY_API_KEY.trim(),
            api_secret: process.env.CLOUDINARY_API_SECRET.trim(),
            secure: true
        });
        configured = true;
    }
    return cloudinary_1.v2;
}
