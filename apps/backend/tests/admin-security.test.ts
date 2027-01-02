import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import { app } from '../src/app';
import { generateAccessToken } from '../src/utils/jwt.utils';
import {
  getSecurityRetentionDays,
  hashIp,
  maskIp,
  parseDurationToMs,
  parseUserAgent
} from '../src/utils/userAgent.utils';
import { getStartOfTodayIST } from '../src/controllers/adminSecurity.controller';
import {
  activityIdParamsSchema,
  revokeSessionBodySchema,
  securityActivityQuerySchema,
  securitySessionsQuerySchema
} from '../src/validators/adminSecurity.validator';
import { LoginActivity } from '../src/models/LoginActivity.model';
import { UserSession } from '../src/models/UserSession.model';
import { AdminAuditLog } from '../src/models/AdminAuditLog.model';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-value-at-least-32-chars';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-value-at-least-32-chars';

const innovatorToken = generateAccessToken({
  userId: '507f1f77bcf86cd799439011',
  role: 'innovator',
  email: 'student@test.local',
  type: 'access'
});

const companyToken = generateAccessToken({
  userId: '507f1f77bcf86cd799439012',
  role: 'company',
  email: 'company@test.local',
  type: 'access'
});

const adminToken = generateAccessToken({
  userId: '507f1f77bcf86cd799439013',
  role: 'admin',
  email: 'admin@test.local',
  sid: '507f1f77bcf86cd799439099',
  type: 'access'
});

let server: http.Server;
let baseUrl = '';

before(async () => {
  await new Promise<void>((resolve) => {
    server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('Security Utilities (User-Agent, IP Privacy, IST Day Boundary)', () => {
  it('parses browser, OS, and deviceType accurately without fingerprinting', () => {
    const winChrome = parseUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
    );
    assert.equal(winChrome.browser, 'Chrome 126');
    assert.equal(winChrome.os, 'Windows 10/11');
    assert.equal(winChrome.deviceType, 'desktop');

    const iosSafari = parseUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'
    );
    assert.equal(iosSafari.browser, 'Safari 17');
    assert.equal(iosSafari.os, 'iOS 17');
    assert.equal(iosSafari.deviceType, 'mobile');

    const edge = parseUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0.0.0 Safari/537.36 Edg/125.0.0.0'
    );
    assert.equal(edge.browser, 'Edge 125');

    const unknown = parseUserAgent('');
    assert.deepEqual(unknown, { browser: 'Unknown', os: 'Unknown', deviceType: 'unknown' });
  });

  it('masks IPv4 and IPv6 addresses and hashes deterministically with HMAC-SHA256', () => {
    assert.equal(maskIp('203.0.113.42'), '203.0.113.xxx');
    assert.equal(maskIp('::ffff:192.168.1.99'), '192.168.1.xxx');
    assert.equal(maskIp('2001:0db8:85a3:0000:0000:8a2e:0370:7334'), '2001:0db8:85a3:xxxx');
    assert.equal(maskIp('::1'), '127.0.0.xxx');

    const h1 = hashIp('203.0.113.42');
    const h2 = hashIp('::ffff:203.0.113.42');
    assert.equal(h1, h2);
    assert.ok(!h1.includes('203.0.113'));
    assert.equal(h1.length, 64);
  });

  it('parses JWT durations and clamps retention days safely', () => {
    assert.equal(parseDurationToMs('15m', 1), 15 * 60 * 1000);
    assert.equal(parseDurationToMs('7d', 1), 7 * 24 * 60 * 60 * 1000);
    assert.equal(parseDurationToMs('invalid', 999), 999);
    assert.equal(getSecurityRetentionDays(), 90);
  });

  it('computes start of today in IST (Asia/Kolkata) as exact UTC midnight offset', () => {
    const startIst = getStartOfTodayIST();
    // 00:00:00 IST is always 18:30:00 UTC of the previous UTC date
    assert.equal(startIst.getUTCHours(), 18);
    assert.equal(startIst.getUTCMinutes(), 30);
    assert.equal(startIst.getUTCSeconds(), 0);
    assert.ok(startIst.getTime() <= Date.now());
  });
});

describe('Security Center Models & Secret-Exclusion Invariants', () => {
  it('never defines password, raw JWT, refreshToken, or cookie fields on LoginActivity', () => {
    const paths = Object.keys(LoginActivity.schema.paths);
    for (const forbidden of ['password', 'passwordHash', 'accessToken', 'refreshToken', 'jwt', 'cookie', 'apiKey']) {
      assert.ok(!paths.includes(forbidden), `Forbidden field ${forbidden} found on LoginActivity schema`);
    }
    assert.equal(LoginActivity.schema.path('ipHash')?.options?.select, false);
  });

  it('hides refreshTokenHash and ipHash by default on UserSession', () => {
    assert.equal(UserSession.schema.path('refreshTokenHash')?.options?.select, false);
    assert.equal(UserSession.schema.path('ipHash')?.options?.select, false);
  });

  it('defines query and TTL retention indexes across security collections', () => {
    const loginIndexes = LoginActivity.schema.indexes();
    assert.ok(loginIndexes.some((idx) => idx[0].userId === 1 && idx[0].occurredAt === -1));
    assert.ok(loginIndexes.some((idx) => idx[0].eventType === 1 && idx[0].occurredAt === -1));
    assert.ok(loginIndexes.some((idx) => typeof idx[1]?.expireAfterSeconds === 'number'));

    const sessionIndexes = UserSession.schema.indexes();
    assert.ok(sessionIndexes.some((idx) => idx[0].userId === 1 && idx[0].status === 1));
    assert.ok(sessionIndexes.some((idx) => typeof idx[1]?.expireAfterSeconds === 'number'));

    const auditIndexes = AdminAuditLog.schema.indexes();
    assert.ok(auditIndexes.some((idx) => idx[0].adminId === 1 && idx[0].occurredAt === -1));
    assert.ok(auditIndexes.some((idx) => typeof idx[1]?.expireAfterSeconds === 'number'));
  });
});

describe('Admin Security Validators', () => {
  it('validates activity, session, and revocation schemas strictly', () => {
    assert.equal(securityActivityQuerySchema.safeParse({ page: '1', limit: '25', role: 'innovator' }).success, true);
    assert.equal(securityActivityQuerySchema.safeParse({ limit: '500' }).success, false);
    assert.equal(securityActivityQuerySchema.safeParse({ from: 'not-a-date' }).success, false);
    assert.equal(securitySessionsQuerySchema.safeParse({ status: 'active' }).success, true);
    assert.equal(activityIdParamsSchema.safeParse({ id: 'invalid-id' }).success, false);
    assert.equal(activityIdParamsSchema.safeParse({ id: '507f1f77bcf86cd799439011' }).success, true);
    assert.equal(revokeSessionBodySchema.parse({}).reason, 'revoked_by_admin');
  });
});

describe('Admin Security Center API Access Control (HTTP 401 / 403 / 404)', () => {
  const securityEndpoints: Array<['GET' | 'POST', string]> = [
    ['GET', '/api/admin/security/overview'],
    ['GET', '/api/admin/security/login-activity'],
    ['GET', '/api/admin/security/login-activity/507f1f77bcf86cd799439011'],
    ['GET', '/api/admin/security/sessions'],
    ['POST', '/api/admin/security/sessions/507f1f77bcf86cd799439011/revoke'],
    ['GET', '/api/admin/security/events'],
    ['GET', '/api/admin/security/audit-logs']
  ];

  it('rejects unauthenticated requests with 401 on all security endpoints', async () => {
    for (const [method, path] of securityEndpoints) {
      const res = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(res.status, 401, `Expected 401 for unauthenticated ${method} ${path}, got ${res.status}`);
    }
  });

  it('blocks students (innovators) with 403 on all security endpoints', async () => {
    for (const [method, path] of securityEndpoints) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { Authorization: `Bearer ${innovatorToken}`, 'Content-Type': 'application/json' },
        body: method === 'POST' ? JSON.stringify({}) : undefined
      });
      assert.equal(res.status, 403, `Expected 403 for innovator ${method} ${path}, got ${res.status}`);
    }
  });

  it('blocks company accounts with 403 on all security endpoints', async () => {
    for (const [method, path] of securityEndpoints) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { Authorization: `Bearer ${companyToken}`, 'Content-Type': 'application/json' },
        body: method === 'POST' ? JSON.stringify({}) : undefined
      });
      assert.equal(res.status, 403, `Expected 403 for company ${method} ${path}, got ${res.status}`);
    }
  });

  it('does not expose any public login-history endpoints', async () => {
    for (const path of ['/api/login-activity', '/api/security/overview', '/api/security/sessions']) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, 404, `Expected 404 for public path ${path}, got ${res.status}`);
    }
  });

  it('rejects malformed session/activity IDs with 400 validation error', async () => {
    const legacyAdminToken = generateAccessToken({
      userId: '507f1f77bcf86cd799439013',
      role: 'admin',
      email: 'admin@test.local',
      type: 'access'
    });
    const res = await fetch(`${baseUrl}/api/admin/security/login-activity/not-an-id`, {
      headers: { Authorization: `Bearer ${legacyAdminToken}` }
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as any;
    assert.equal(body.code, 'VALIDATION_ERROR');

    const revokeRes = await fetch(`${baseUrl}/api/admin/security/sessions/not-an-id/revoke`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${legacyAdminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    });
    assert.equal(revokeRes.status, 400);
  });

  it('fails closed with 401 when verifying a session-bound token whose session cannot be verified', async () => {
    const res = await fetch(`${baseUrl}/api/admin/security/overview`, {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    assert.equal(res.status, 401);
  });
});
