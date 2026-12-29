/*
 * Purpose: Socket.IO handshake JWT authentication helper (supports Bearer token AND HttpOnly cookies).
 */

import type { Socket } from 'socket.io';
import type { IJWTPayload } from '@oim/shared';
import { verifyAccessToken } from '../utils/jwt.utils';

function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

export function extractSocketToken(socket: Socket): string | null {
  const authToken = typeof socket.handshake.auth?.token === 'string' ? socket.handshake.auth.token.trim() : '';
  if (authToken && authToken !== 'mock-session-or-jwt') {
    return authToken.startsWith('Bearer ') ? authToken.slice(7).trim() : authToken;
  }

  const headerAuth = typeof socket.handshake.headers.authorization === 'string'
    ? socket.handshake.headers.authorization
    : '';
  if (headerAuth.startsWith('Bearer ')) {
    return headerAuth.slice(7).trim();
  }

  const cookies = parseCookieHeader(socket.handshake.headers.cookie);
  return cookies.accessToken ?? null;
}

export function authenticateSocket(socket: Socket, next: (err?: Error) => void): void {
  const token = extractSocketToken(socket);
  if (!token) {
    return next(new Error('Unauthorized: Authentication token required'));
  }

  try {
    const decoded = verifyAccessToken(token) as IJWTPayload;
    socket.data.user = decoded;
    socket.data.userId = decoded.userId;
    return next();
  } catch {
    return next(new Error('Unauthorized: Invalid or expired token'));
  }
}
