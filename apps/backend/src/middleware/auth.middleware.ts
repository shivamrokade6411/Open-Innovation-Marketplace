/*
 * Purpose: JWT authentication middleware.
 */

import type { NextFunction, Request, Response } from 'express';
import { TokenExpiredError } from 'jsonwebtoken';
import type { IJWTPayload } from '@oim/shared';
import { AppError, unauthorized } from './errorHandler.middleware';
import { verifyAccessToken, verifyRefreshToken } from '../utils/jwt.utils';

function extractBearerToken(header: string | undefined): string | null {
  if (!header) {
    return null;
  }
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

export function authenticateJWT(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req.headers.authorization) || req.cookies?.accessToken;
  if (!token) {
    return next(unauthorized('Authentication required'));
  }

  try {
    const decoded = verifyAccessToken(token);
    req.user = { ...decoded, id: decoded.userId };
    return next();
  } catch (error: unknown) {
    if (error instanceof TokenExpiredError) {
      return next(new AppError('Access token expired', 401, 'TOKEN_EXPIRED'));
    }
    return next(unauthorized('Invalid or expired token'));
  }
}

export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const token = extractBearerToken(req.headers.authorization) || req.cookies?.accessToken;
  if (!token) {
    return next();
  }

  try {
    const decoded = verifyAccessToken(token);
    req.user = { ...decoded, id: decoded.userId };
  } catch {
    // Proceed unauthenticated for optional auth routes
  }
  return next();
}

export function authenticateRefreshToken(token: string): IJWTPayload {
  try {
    return verifyRefreshToken(token);
  } catch {
    throw unauthorized('Invalid refresh token');
  }
}
