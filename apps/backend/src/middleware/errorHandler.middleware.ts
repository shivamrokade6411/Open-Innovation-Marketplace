/*
 * Purpose: Application error types and global Express error handling.
 */

import type { ErrorRequestHandler, NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import multer from 'multer';
import { JsonWebTokenError, TokenExpiredError } from 'jsonwebtoken';
import { ZodError } from 'zod';
import winston from 'winston';

export class AppError extends Error {
  statusCode: number;
  code: string;
  isOperational: boolean;

  constructor(message: string, statusCode = 500, code = 'INTERNAL_SERVER_ERROR', isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}

export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL ?? (process.env.NODE_ENV === 'production' ? 'info' : 'debug'),
  silent: process.env.NODE_ENV === 'test',
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  transports: [new winston.transports.Console()]
});

export const errorHandler: ErrorRequestHandler = (error: unknown, req: Request, res: Response, _next: NextFunction): void => {
  const isProduction = process.env.NODE_ENV === 'production';
  let appError: AppError;

  if (error instanceof AppError) {
    appError = error;
  } else if (error instanceof ZodError) {
    appError = new AppError(error.issues.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`).join(', '), 400, 'VALIDATION_ERROR');
  } else if (error instanceof TokenExpiredError) {
    appError = new AppError('Token expired', 401, 'TOKEN_EXPIRED');
  } else if (error instanceof JsonWebTokenError) {
    appError = new AppError('Invalid token', 401, 'INVALID_TOKEN');
  } else if (error instanceof multer.MulterError) {
    const message = error.code === 'LIMIT_FILE_SIZE' ? 'Uploaded file exceeds the allowed size limit' : error.message;
    appError = new AppError(message, 400, 'UPLOAD_ERROR');
  } else if (error instanceof mongoose.Error.CastError) {
    appError = new AppError(isProduction ? 'Invalid resource identifier' : `Invalid ${error.path}`, 400, 'CAST_ERROR');
  } else if (error instanceof mongoose.Error.ValidationError) {
    appError = new AppError(Object.values(error.errors).map((entry) => entry.message).join(', '), 400, 'VALIDATION_ERROR');
  } else if (typeof error === 'object' && error !== null && 'code' in error && (error as { code?: unknown }).code === 11000) {
    appError = new AppError('Resource already exists', 409, 'DUPLICATE_KEY');
  } else if (error instanceof Error) {
    appError = new AppError(isProduction ? 'Internal server error' : error.message, 500, 'INTERNAL_SERVER_ERROR', false);
  } else {
    appError = new AppError('Internal server error', 500, 'INTERNAL_SERVER_ERROR', false);
  }

  logger.error('Request failed', {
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

export function forbidden(message: string): AppError {
  return new AppError(message, 403, 'FORBIDDEN');
}

export function unauthorized(message: string): AppError {
  return new AppError(message, 401, 'UNAUTHORIZED');
}

export function validationError(message: string): AppError {
  return new AppError(message, 400, 'VALIDATION_ERROR');
}

export function notFound(message = 'Resource not found'): AppError {
  return new AppError(message, 404, 'NOT_FOUND');
}
