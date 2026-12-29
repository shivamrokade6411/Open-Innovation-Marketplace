/*
 * Purpose: Safe regex and URL utility helpers to prevent ReDoS and SSRF.
 */

import { isIP } from 'net';

/**
 * Escape special regex metacharacters from untrusted user input.
 */
export function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Build a case-insensitive literal regex from untrusted input, capped in length.
 */
export function safeRegex(input: string, maxLength = 100): RegExp {
  const trimmed = input.trim().slice(0, maxLength);
  return new RegExp(escapeRegex(trimmed), 'i');
}

/**
 * Check whether an IP address is private, loopback, link-local, or reserved.
 */
function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::' || normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) {
    return true;
  }
  const v4Match = normalized.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  const ipv4 = v4Match ? v4Match[1] : normalized;
  if (!ipv4.includes('.')) return false;
  const parts = ipv4.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127)
  );
}

/**
 * Validate that a URL uses http(s) and does not target localhost or private IP ranges.
 */
export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      hostname === 'localhost' ||
      hostname.endsWith('.local') ||
      hostname.endsWith('.internal') ||
      hostname === 'metadata.google.internal'
    ) {
      return false;
    }
    if (isIP(hostname) !== 0 && isPrivateOrReservedIp(hostname)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Clamp pagination query parameters to safe positive bounds.
 */
export function parsePagination(
  pageRaw: unknown,
  limitRaw: unknown,
  defaultLimit = 12,
  maxLimit = 100
): { page: number; limit: number; skip: number } {
  const pageNum = Number(pageRaw);
  const limitNum = Number(limitRaw);
  const page = Number.isFinite(pageNum) && pageNum >= 1 ? Math.floor(pageNum) : 1;
  const limit = Number.isFinite(limitNum) && limitNum >= 1 ? Math.min(Math.floor(limitNum), maxLimit) : defaultLimit;
  return { page, limit, skip: (page - 1) * limit };
}

/**
 * Parse a safe optional HTTP(S) URL string (used in Zod refinements).
 */
export function isHttpUrl(value: string): boolean {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
