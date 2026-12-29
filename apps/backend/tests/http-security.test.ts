import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import jwt from 'jsonwebtoken';
import { app } from '../src/app';
import { generateAccessToken } from '../src/utils/jwt.utils';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-value-at-least-32-chars';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-value-at-least-32-chars';

let server: http.Server;
let baseUrl = '';

const innovatorToken = generateAccessToken({
  userId: '507f1f77bcf86cd799439011',
  role: 'innovator',
  email: 'innovator@test.local',
  type: 'access'
});

const companyToken = generateAccessToken({
  userId: '507f1f77bcf86cd799439012',
  role: 'company',
  email: 'company@test.local',
  type: 'access'
});

const expiredAccessToken = jwt.sign(
  { userId: '507f1f77bcf86cd799439011', role: 'innovator', email: 'innovator@test.local', type: 'access' },
  process.env.JWT_ACCESS_SECRET!,
  { algorithm: 'HS256', expiresIn: '-10s' }
);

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

describe('HTTP API Security, Authorization & Route Integrity', () => {
  it('sets Helmet security headers and reports payments disabled on health', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    const body = (await res.json()) as any;
    assert.equal(body.data.integrations.payments, false);
  });

  it('rejects public admin registration with 400', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bad Actor',
        email: 'bad@example.com',
        password: 'StrongPassword123!',
        role: 'admin'
      })
    });
    assert.equal(res.status, 400);
    const body = (await res.json()) as any;
    assert.equal(body.code, 'VALIDATION_ERROR');
  });

  it('returns 401 for unauthenticated access to protected endpoints', async () => {
    const protectedEndpoints: Array<[string, string]> = [
      ['GET', '/api/auth/me'],
      ['GET', '/api/admin/users'],
      ['GET', '/api/admin/analytics'],
      ['GET', '/api/notifications'],
      ['GET', '/api/messages/conversations'],
      ['GET', '/api/certificates/user/my-certificates'],
      ['GET', '/api/submissions/507f1f77bcf86cd799439011/feedback'],
      ['GET', '/api/grading/submissions']
    ];

    for (const [method, path] of protectedEndpoints) {
      const res = await fetch(`${baseUrl}${path}`, { method });
      assert.equal(res.status, 401, `Expected 401 for ${method} ${path}, got ${res.status}`);
    }
  });

  it('returns 401 TOKEN_EXPIRED (never 500) for expired access tokens', async () => {
    const res = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${expiredAccessToken}` }
    });
    assert.equal(res.status, 401);
    const body = (await res.json()) as any;
    assert.equal(body.code, 'TOKEN_EXPIRED');
  });

  it('enforces role-based authorization (RBAC) strictly', async () => {
    const innovatorForbidden = [
      ['GET', '/api/admin/users'],
      ['GET', '/api/admin/analytics'],
      ['POST', '/api/challenges'],
      ['GET', '/api/companies/dashboard-stats'],
      ['GET', '/api/grading/submissions'],
      ['POST', '/api/blog']
    ] as const;

    for (const [method, path] of innovatorForbidden) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { Authorization: `Bearer ${innovatorToken}`, 'Content-Type': 'application/json' },
        body: method === 'POST' ? JSON.stringify({}) : undefined
      });
      assert.equal(res.status, 403, `Expected 403 for innovator ${method} ${path}, got ${res.status}`);
    }

    const companyForbidden = [
      ['GET', '/api/admin/users'],
      ['POST', '/api/submissions'],
      ['POST', '/api/blog']
    ] as const;

    for (const [method, path] of companyForbidden) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { Authorization: `Bearer ${companyToken}`, 'Content-Type': 'application/json' },
        body: method === 'POST' ? JSON.stringify({}) : undefined
      });
      assert.equal(res.status, 403, `Expected 403 for company ${method} ${path}, got ${res.status}`);
    }
  });

  it('keeps /api/grading/submissions unshadowed by /api/grading/:id', async () => {
    // Innovator gets 403 (role check), NOT 400 Invalid grading ID
    const res = await fetch(`${baseUrl}/api/grading/submissions`, {
      headers: { Authorization: `Bearer ${innovatorToken}` }
    });
    assert.equal(res.status, 403);
  });

  it('disables fake payment webhooks and checkout cleanly with 503', async () => {
    const webhookRes = await fetch(`${baseUrl}/api/payments/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gatewayOrderId: 'fake_123', success: true })
    });
    assert.equal(webhookRes.status, 503);

    const checkoutRes = await fetch(`${baseUrl}/api/payments/checkout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${companyToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amount: 500, type: 'prize' })
    });
    assert.equal(checkoutRes.status, 503);
  });

  it('disables standalone simulated sandbox grading with 503', async () => {
    const res = await fetch(`${baseUrl}/api/grading/submit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${innovatorToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: 'console.log(1)' })
    });
    assert.equal(res.status, 503);
  });

  it('returns standardized 404 JSON for unknown API routes', async () => {
    const res = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(res.status, 404);
    const body = (await res.json()) as any;
    assert.equal(body.success, false);
    assert.equal(body.code, 'NOT_FOUND');
  });
});
