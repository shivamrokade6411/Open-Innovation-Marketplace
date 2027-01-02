/*
 * Purpose: Privacy-safe User-Agent parser, IP masking/hashing, and duration helpers for login security tracking.
 * Note: Intentionally avoids browser fingerprinting or covert client tracking.
 */

import crypto from 'crypto';
import type { Request } from 'express';
import type { DeviceType } from '@oim/shared';

export interface ParsedClientInfo {
  browser: string;
  os: string;
  deviceType: DeviceType;
  ipMasked: string;
  ipHash: string;
}

export function parseUserAgent(uaRaw: string | undefined): {
  browser: string;
  os: string;
  deviceType: DeviceType;
} {
  const ua = (uaRaw ?? '').trim();
  if (!ua) {
    return { browser: 'Unknown', os: 'Unknown', deviceType: 'unknown' };
  }

  // Order matters because Edge/Opera/Brave include Chrome/Safari tokens
  let browser = 'Unknown';
  const matchEdge = ua.match(/Edg(?:A|iOS)?\/(\d+)/i);
  const matchOpera = ua.match(/(?:OPR|Opera)\/(\d+)/i);
  const matchFirefox = ua.match(/(?:Firefox|FxiOS)\/(\d+)/i);
  const matchChrome = ua.match(/(?:Chrome|CriOS)\/(\d+)/i);
  const matchSafari = ua.match(/Version\/(\d+).*Safari/i);
  const matchCurl = ua.match(/^curl\/(\d+(?:\.\d+)?)/i);
  const matchNode = ua.match(/\bnode\b/i);

  if (matchEdge) {
    browser = `Edge ${matchEdge[1]}`;
  } else if (matchOpera) {
    browser = `Opera ${matchOpera[1]}`;
  } else if (matchFirefox) {
    browser = `Firefox ${matchFirefox[1]}`;
  } else if (matchChrome) {
    browser = `Chrome ${matchChrome[1]}`;
  } else if (matchSafari) {
    browser = `Safari ${matchSafari[1]}`;
  } else if (matchCurl) {
    browser = `cURL ${matchCurl[1]}`;
  } else if (matchNode) {
    browser = 'API Client';
  }

  let os = 'Unknown';
  if (/Windows NT 10\.0/i.test(ua)) {
    os = 'Windows 10/11';
  } else if (/Windows NT 6\.3/i.test(ua)) {
    os = 'Windows 8.1';
  } else if (/Windows NT 6\.1/i.test(ua)) {
    os = 'Windows 7';
  } else if (/Windows/i.test(ua)) {
    os = 'Windows';
  } else if (/Android\s*(\d+)?/i.test(ua)) {
    const m = ua.match(/Android\s*(\d+)/i);
    os = m ? `Android ${m[1]}` : 'Android';
  } else if (/iPhone|iPad|iPod/i.test(ua)) {
    const m = ua.match(/OS\s+(\d+)[_\d]*/i);
    os = m ? `iOS ${m[1]}` : 'iOS';
  } else if (/Mac OS X\s*(\d+[_\d]*)?/i.test(ua)) {
    const m = ua.match(/Mac OS X\s*(\d+)/i);
    os = m ? `macOS ${m[1]}` : 'macOS';
  } else if (/CrOS/i.test(ua)) {
    os = 'ChromeOS';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
  }

  let deviceType: DeviceType = 'desktop';
  if (/iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(ua)) {
    deviceType = 'tablet';
  } else if (/Mobi|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua)) {
    deviceType = 'mobile';
  } else if (browser === 'Unknown' && os === 'Unknown') {
    deviceType = 'unknown';
  }

  return { browser, os, deviceType };
}

export function getClientIp(req: Request): string {
  const ip = req.ip || req.socket?.remoteAddress || '';
  return ip.trim().replace(/^::ffff:/i, '');
}

/**
 * Privacy-minimized IP representation (e.g., 203.0.113.xxx or masked IPv6).
 * Full client IPs are not exposed in general admin responses or logs.
 */
export function maskIp(rawIp: string): string {
  const ip = rawIp.trim().replace(/^::ffff:/i, '');
  if (!ip) return 'unknown';

  if (ip === '::1' || ip === '127.0.0.1') {
    return '127.0.0.xxx';
  }

  if (ip.includes('.')) {
    const parts = ip.split('.');
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.xxx`;
    }
  }

  if (ip.includes(':')) {
    const segments = ip.split(':');
    return `${segments.slice(0, 3).join(':')}:xxxx`;
  }

  return 'unknown';
}

/**
 * One-way keyed SHA-256 hash of an IP address solely for suspicious-attempt correlation.
 */
export function hashIp(rawIp: string): string {
  const normalized = rawIp.trim().replace(/^::ffff:/i, '').toLowerCase();
  if (!normalized) return 'unknown';
  const salt =
    process.env.SECURITY_IP_HASH_SALT ||
    process.env.JWT_REFRESH_SECRET ||
    process.env.JWT_ACCESS_SECRET ||
    'oim-security-ip-hash';
  return crypto.createHmac('sha256', salt).update(normalized).digest('hex');
}

export function extractClientInfo(req: Request): ParsedClientInfo {
  const rawIp = getClientIp(req);
  const { browser, os, deviceType } = parseUserAgent(
    typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined
  );
  return {
    browser,
    os,
    deviceType,
    ipMasked: maskIp(rawIp),
    ipHash: hashIp(rawIp)
  };
}

/**
 * Parse simple JWT duration strings like '15m', '7d', '30d', '12h', '60s' into milliseconds.
 */
export function parseDurationToMs(input: string | undefined, fallbackMs: number): number {
  if (!input) return fallbackMs;
  const match = input.trim().match(/^(\d+)\s*([smhd])$/i);
  if (!match) return fallbackMs;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  if (!Number.isFinite(value) || value <= 0) return fallbackMs;
  switch (unit) {
    case 's':
      return value * 1000;
    case 'm':
      return value * 60 * 1000;
    case 'h':
      return value * 60 * 60 * 1000;
    case 'd':
      return value * 24 * 60 * 60 * 1000;
    default:
      return fallbackMs;
  }
}

export function getSecurityRetentionDays(): number {
  const parsed = Number(process.env.SECURITY_LOG_RETENTION_DAYS);
  if (Number.isFinite(parsed) && parsed >= 7 && parsed <= 365) {
    return Math.floor(parsed);
  }
  return 90;
}
