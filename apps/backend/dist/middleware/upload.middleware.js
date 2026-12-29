"use strict";
/*
 * Purpose: File upload middleware with MIME, extension, and bounded size validation.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.upload = void 0;
exports.uploadSingle = uploadSingle;
exports.uploadMultiple = uploadMultiple;
exports.uploadMixed = uploadMixed;
const path_1 = __importDefault(require("path"));
const multer_1 = __importDefault(require("multer"));
const errorHandler_middleware_1 = require("./errorHandler.middleware");
const memoryStorage = multer_1.default.memoryStorage();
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
function fileFilter(_req, file, callback) {
    const ext = path_1.default.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIMES.has(file.mimetype) || (ext && !ALLOWED_EXTENSIONS.has(ext))) {
        callback(new errorHandler_middleware_1.AppError('Unsupported file type. Allowed: PDF, PNG, JPG, WEBP, MP4, MOV, WEBM, ZIP', 400, 'INVALID_FILE_TYPE'));
        return;
    }
    callback(null, true);
}
exports.upload = (0, multer_1.default)({
    storage: memoryStorage,
    fileFilter,
    limits: {
        fileSize: 20 * 1024 * 1024, // 20MB per file cap to prevent memory exhaustion
        files: 4
    }
});
function uploadSingle(fieldName) {
    return exports.upload.single(fieldName);
}
function uploadMultiple(fieldName, maxCount) {
    return exports.upload.array(fieldName, maxCount);
}
function uploadMixed() {
    return exports.upload.fields([
        { name: 'pdf', maxCount: 1 },
        { name: 'video', maxCount: 1 },
        { name: 'code', maxCount: 1 },
        { name: 'image', maxCount: 1 }
    ]);
}
