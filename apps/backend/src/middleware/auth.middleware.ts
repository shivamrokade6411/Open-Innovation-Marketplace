/*
 * Purpose: JWT authentication middleware.
 */

import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { TokenExpiredError } from 'jsonwebtoken';
import type { IJWTPayload } from '@oim/shared';
import { AppError, unauthorized } from './errorHandler.middleware';
import { verifyAccessToken, verifyRefreshToken } from '../utils/jwt.utils';
import { UserSession } from '../models/UserSession.model';

const LAST_ACTIVITY_THROTTLE_MS = 2 * 60 * 1000; // Update at most once every 2 minutes

function extractBearerToken(header: string | undefined): string | null {
  if (!header) {
    return null;
  }
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

export async function authenticateJWT(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const token = extractBearerToken(req.headers.authorization) || req.cookies?.accessToken;
  if (!token) {
    return next(unauthorized('Authentication required'));
  }

  let decoded: IJWTPayload;
  try {
    decoded = verifyAccessToken(token);
  } catch (error: unknown) {
    if (error instanceof TokenExpiredError) {
      return next(new AppError('Access token expired', 401, 'TOKEN_EXPIRED'));
    }
    return next(unauthorized('Invalid or expired token'));
  }

  // If the token is bound to a tracked session, verify the session is still active
  if (decoded.sid && mongoose.isValidObjectId(decoded.sid)) {
    try {
      const now = new Date();
      const session = await UserSession.findOne({
        _id: decoded.sid,
        userId: decoded.userId
      })
        .select('status expiresAt lastActivityAt')
        .lean();

      if (!session || session.status !== 'active') {
        return next(new AppError('Session has been revoked or ended', 401, 'SESSION_REVOKED'));
      }
      if (session.expiresAt <= now) {
        return next(new AppError('Session has expired', 401, 'SESSION_EXPIRED'));
      }

      if (!session.lastActivityAt || now.getTime() - new Date(session.lastActivityAt).getTime() >= LAST_ACTIVITY_THROTTLE_MS) {
        void UserSession.updateOne(
          { _id: decoded.sid, status: 'active' },
          { $set: { lastActivityAt: now } }
        ).catch(() => undefined);
      }
    } catch {
      // Fail closed on unexpected database lookup error when checking a session-bound token
      return next(unauthorized('Unable to verify session status'));
    }
  }

  req.user = { ...decoded, id: decoded.userId };
  return next();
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
