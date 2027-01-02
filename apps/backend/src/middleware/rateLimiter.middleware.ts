/*
 * Purpose: Rate limiting middleware with bounded memory cleanup and tiered limits.
 * Note: For multi-instance horizontal scaling, swap backing store to Redis.
 */

import type { NextFunction, Request, Response } from 'express';
import { AppError } from './errorHandler.middleware';

export function createRateLimiter(limit: number, windowMs: number, message = 'Too many requests, please try again later') {
  const requestBuckets = new Map<string, { count: number; resetAt: number }>();

  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of requestBuckets.entries()) {
      if (bucket.resetAt <= now) {
        requestBuckets.delete(key);
      }
    }
  }, Math.min(windowMs, 5 * 60 * 1000));
  cleanup.unref?.();

  return (req: Request, res: Response, next: NextFunction): void => {
    if (process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true') {
      return next();
    }

    const key = `${req.ip ?? req.socket.remoteAddress ?? 'unknown'}:${req.baseUrl}`;
    const now = Date.now();
    const bucket = requestBuckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      requestBuckets.set(key, { count: 1, resetAt: now + windowMs });
      res.setHeader('X-RateLimit-Limit', String(limit));
      res.setHeader('X-RateLimit-Remaining', String(limit - 1));
      return next();
    }

    if (bucket.count >= limit) {
      const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retryAfter));
      return next(new AppError(message, 429, 'RATE_LIMITED'));
    }

    bucket.count += 1;
    requestBuckets.set(key, bucket);
    res.setHeader('X-RateLimit-Limit', String(limit));
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, limit - bucket.count)));
    return next();
  };
}

export const globalRateLimiter = createRateLimiter(300, 15 * 60 * 1000);
export const authRateLimiter = createRateLimiter(15, 15 * 60 * 1000, 'Too many authentication attempts, please wait 15 minutes');
export const refreshRateLimiter = createRateLimiter(60, 15 * 60 * 1000, 'Too many token refresh requests');
export const aiRateLimiter = createRateLimiter(10, 15 * 60 * 1000, 'Too many AI evaluation requests, please wait');
export const adminSecurityRateLimiter = createRateLimiter(
  120,
  15 * 60 * 1000,
  'Too many security dashboard requests, please wait'
);
