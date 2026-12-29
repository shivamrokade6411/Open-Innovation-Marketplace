"use strict";
/*
 * Purpose: Application error types and global Express error handling.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.errorHandler = exports.logger = exports.AppError = void 0;
exports.forbidden = forbidden;
exports.unauthorized = unauthorized;
exports.validationError = validationError;
exports.notFound = notFound;
const mongoose_1 = __importDefault(require("mongoose"));
const multer_1 = __importDefault(require("multer"));
const jsonwebtoken_1 = require("jsonwebtoken");
const zod_1 = require("zod");
const winston_1 = __importDefault(require("winston"));
class AppError extends Error {
    statusCode;
    code;
    isOperational;
    constructor(message, statusCode = 500, code = 'INTERNAL_SERVER_ERROR', isOperational = true) {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.isOperational = isOperational;
        Object.setPrototypeOf(this, new.target.prototype);
        Error.captureStackTrace(this, this.constructor);
    }
}
exports.AppError = AppError;
exports.logger = winston_1.default.createLogger({
    level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
    silent: process.env.NODE_ENV === 'test',
    format: winston_1.default.format.combine(winston_1.default.format.timestamp(), winston_1.default.format.json()),
    transports: [new winston_1.default.transports.Console()]
});
const errorHandler = (error, req, res, _next) => {
    const isProduction = process.env.NODE_ENV === 'production';
    let appError;
    if (error instanceof AppError) {
        appError = error;
    }
    else if (error instanceof zod_1.ZodError) {
        appError = new AppError(error.issues.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`).join(', '), 400, 'VALIDATION_ERROR');
    }
    else if (error instanceof jsonwebtoken_1.TokenExpiredError) {
        appError = new AppError('Token expired', 401, 'TOKEN_EXPIRED');
    }
    else if (error instanceof jsonwebtoken_1.JsonWebTokenError) {
        appError = new AppError('Invalid token', 401, 'INVALID_TOKEN');
    }
    else if (error instanceof multer_1.default.MulterError) {
        const message = error.code === 'LIMIT_FILE_SIZE' ? 'Uploaded file exceeds the allowed size limit' : error.message;
        appError = new AppError(message, 400, 'UPLOAD_ERROR');
    }
    else if (error instanceof mongoose_1.default.Error.CastError) {
        appError = new AppError(isProduction ? 'Invalid resource identifier' : `Invalid ${error.path}`, 400, 'CAST_ERROR');
    }
    else if (error instanceof mongoose_1.default.Error.ValidationError) {
        appError = new AppError(Object.values(error.errors).map((entry) => entry.message).join(', '), 400, 'VALIDATION_ERROR');
    }
    else if (typeof error === 'object' && error !== null && 'code' in error && error.code === 11000) {
        appError = new AppError('Resource already exists', 409, 'DUPLICATE_KEY');
    }
    else if (error instanceof Error) {
        appError = new AppError(isProduction ? 'Internal server error' : error.message, 500, 'INTERNAL_SERVER_ERROR', false);
    }
    else {
        appError = new AppError('Internal server error', 500, 'INTERNAL_SERVER_ERROR', false);
    }
    exports.logger.error('Request failed', {
        path: req.path,
        method: req.method,
        statusCode: appError.statusCode,
        code: appError.code,
        message: error instanceof Error ? error.message : appError.message,
        ...(isProduction ? {} : { stack: error instanceof Error ? error.stack : undefined })
    });
    res.status(appError.statusCode).json({
        success: false,
        message: appError.message,
        code: appError.code
    });
};
exports.errorHandler = errorHandler;
function forbidden(message) {
    return new AppError(message, 403, 'FORBIDDEN');
}
function unauthorized(message) {
    return new AppError(message, 401, 'UNAUTHORIZED');
}
function validationError(message) {
    return new AppError(message, 400, 'VALIDATION_ERROR');
}
function notFound(message = 'Resource not found') {
    return new AppError(message, 404, 'NOT_FOUND');
}
