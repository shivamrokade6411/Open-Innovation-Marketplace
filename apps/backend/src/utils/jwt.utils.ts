/*
 * Purpose: JWT signing and verification helpers for secure auth flows.
 * Reads secrets lazily so dotenv is guaranteed to be loaded first, and
 * fails fast in production if secrets are missing or too weak.
 */

import crypto from 'crypto';
import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import type { IJWTPayload } from '@oim/shared';

let ephemeralDevAccessSecret: string | null = null;
let ephemeralDevRefreshSecret: string | null = null;

function getSecret(envName: 'JWT_ACCESS_SECRET' | 'JWT_REFRESH_SECRET'): string {
  const configured = process.env[envName]?.trim();
  const isProduction = process.env.NODE_ENV === 'production';

  if (configured && configured.length >= 16) {
    return configured;
  }

  if (isProduction) {
    throw new Error(`${envName} must be set to a strong secret (at least 16 characters) in production`);
  }

  // Generate an ephemeral cryptographically random secret per process in dev/test if unset
  if (envName === 'JWT_ACCESS_SECRET') {
    if (!ephemeralDevAccessSecret) {
      ephemeralDevAccessSecret = crypto.randomBytes(48).toString('hex');
      if (process.env.NODE_ENV !== 'test') {
        console.warn(`[Security Warning] ${envName} is unset or too short; using an ephemeral random secret for this dev session.`);
      }
    }
    return ephemeralDevAccessSecret;
  }

  if (!ephemeralDevRefreshSecret) {
    ephemeralDevRefreshSecret = crypto.randomBytes(48).toString('hex');
    if (process.env.NODE_ENV !== 'test') {
      console.warn(`[Security Warning] ${envName} is unset or too short; using an ephemeral random secret for this dev session.`);
    }
  }
  return ephemeralDevRefreshSecret;
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function generateAccessToken(payload: IJWTPayload): string {
  const expiry = process.env.JWT_ACCESS_EXPIRY ?? '15m';
  const options: SignOptions = { algorithm: 'HS256', expiresIn: expiry as SignOptions['expiresIn'] };
  return jwt.sign({ ...payload, type: 'access' }, getSecret('JWT_ACCESS_SECRET'), options);
}

export function generateRefreshToken(payload: IJWTPayload): string {
  const expiry = process.env.JWT_REFRESH_EXPIRY ?? '7d';
  const jti = crypto.randomUUID();
  const options: SignOptions = { algorithm: 'HS256', expiresIn: expiry as SignOptions['expiresIn'] };
  return jwt.sign({ ...payload, type: 'refresh', jti }, getSecret('JWT_REFRESH_SECRET'), options);
}

export function verifyAccessToken(token: string): IJWTPayload {
  const decoded = jwt.verify(token, getSecret('JWT_ACCESS_SECRET'), { algorithms: ['HS256'] }) as IJWTPayload;
  if (decoded.type && decoded.type !== 'access') {
    throw new jwt.JsonWebTokenError('Invalid token type');
  }
  return decoded;
}

export function verifyRefreshToken(token: string): IJWTPayload {
  const decoded = jwt.verify(token, getSecret('JWT_REFRESH_SECRET'), { algorithms: ['HS256'] }) as IJWTPayload;
  if (decoded.type !== 'refresh') {
    throw new jwt.JsonWebTokenError('Invalid refresh token type');
  }
  return decoded;
}

export function decodeJwt(token: string): JwtPayload | null {
  try {
    return jwt.decode(token) as JwtPayload | null;
  } catch {
    return null;
  }
}
