import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema
} from '../src/validators/auth.validator';
import { challengeSchema } from '../src/validators/challenge.validator';
import { submissionSchema } from '../src/validators/submission.validator';
import { escapeRegex, isSafeExternalUrl, parsePagination, safeRegex } from '../src/utils/security.utils';
import {
  generateAccessToken,
  generateOpaqueToken,
  generateRefreshToken,
  hashToken,
  verifyAccessToken,
  verifyRefreshToken
} from '../src/utils/jwt.utils';

describe('Auth Validators & Privilege Escalation Prevention', () => {
  it('allows public registration as innovator with personal Gmail and academic fields', () => {
    const parsed = registerSchema.safeParse({
      name: 'Ada Lovelace',
      email: 'ada.lovelace@gmail.com',
      password: 'StrongPassword123!',
      role: 'innovator',
      college: 'National Institute of Technology',
      degree: 'B.Tech',
      branch: 'CSE',
      graduationYear: 2027,
      skills: ['TypeScript', 'Node.js']
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.college, 'National Institute of Technology');
      assert.equal(parsed.data.graduationYear, 2027);
    }
  });

  it('rejects out-of-range graduation year in student profile updates', () => {
    assert.equal(updateProfileSchema.safeParse({ graduationYear: 1950 }).success, false);
    assert.equal(updateProfileSchema.safeParse({ graduationYear: 2099 }).success, false);
    assert.equal(updateProfileSchema.safeParse({ graduationYear: 2027, college: 'Any College India' }).success, true);
  });

  it('allows public registration as company', () => {
    const parsed = registerSchema.safeParse({
      name: 'Acme Rep',
      email: 'rep@acme.example',
      password: 'StrongPassword123!',
      role: 'company',
      companyName: 'Acme Corp'
    });
    assert.equal(parsed.success, true);
  });

  it('strictly blocks public registration as admin', () => {
    const parsed = registerSchema.safeParse({
      name: 'Evil Admin',
      email: 'evil@example.com',
      password: 'StrongPassword123!',
      role: 'admin'
    });
    assert.equal(parsed.success, false);
  });

  it('rejects javascript: URLs in registration and profile updates', () => {
    assert.equal(
      registerSchema.safeParse({
        name: 'Test User',
        email: 'test@example.com',
        password: 'StrongPassword123!',
        role: 'innovator',
        portfolioUrl: 'javascript:alert(1)'
      }).success,
      false
    );
    assert.equal(
      updateProfileSchema.safeParse({ avatar: 'javascript:alert(1)' }).success,
      false
    );
    assert.equal(
      updateProfileSchema.safeParse({ avatar: 'https://res.cloudinary.com/demo/image/upload/sample.jpg' }).success,
      true
    );
  });

  it('validates login, resetPassword, and changePassword schemas', () => {
    assert.equal(loginSchema.safeParse({ email: 'not-an-email', password: 'abc' }).success, false);
    assert.equal(resetPasswordSchema.safeParse({ token: 'short', password: 'StrongPassword123!' }).success, false);
    assert.equal(changePasswordSchema.safeParse({ currentPassword: 'old', newPassword: 'short' }).success, false);
    assert.equal(
      changePasswordSchema.safeParse({ currentPassword: 'OldPassword1!', newPassword: 'NewStrongPassword1!' }).success,
      true
    );
  });
});

describe('Challenge & Submission Validators', () => {
  it('validates challenge creation payload and rejects negative prizes', () => {
    const bad = challengeSchema.safeParse({
      title: 'Green AI Grid',
      description: 'Build an intelligent renewable energy forecasting engine for smart cities.',
      problemStatement: 'Grid operators struggle with volatile solar and wind supply predictions.',
      category: 'ai',
      difficulty: 'hard',
      prizes: { first: -100 },
      startDate: '2026-01-01T00:00:00Z',
      deadline: '2026-02-01T00:00:00Z'
    });
    assert.equal(bad.success, false);
  });

  it('coerces FormData comma-separated techStack safely in submissionSchema', () => {
    const parsed = submissionSchema.safeParse({
      challengeId: '507f1f77bcf86cd799439011',
      title: 'Smart Energy Predictor',
      description: 'Full-stack forecasting pipeline with TypeScript API and React dashboard.',
      githubUrl: 'https://github.com/example/repo',
      techStack: 'TypeScript, React, Node.js'
    });
    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.deepEqual(parsed.data.techStack, ['TypeScript', 'React', 'Node.js']);
    }
  });
});

describe('Security Utilities (ReDoS, SSRF, Pagination)', () => {
  it('escapes regex metacharacters cleanly', () => {
    const input = '.*+?^${}()|[]\\';
    const escaped = escapeRegex(input);
    const re = safeRegex(input);
    assert.equal(re.test(input), true);
    assert.equal(re.test('anything else'), false);
    assert.ok(escaped.includes('\\.\\*'));
  });

  it('blocks SSRF targets including localhost, metadata, and private IP ranges', () => {
    assert.equal(isSafeExternalUrl('http://localhost:5000/secret'), false);
    assert.equal(isSafeExternalUrl('http://127.0.0.1/admin'), false);
    assert.equal(isSafeExternalUrl('http://169.254.169.254/latest/meta-data/'), false);
    assert.equal(isSafeExternalUrl('http://10.0.0.1/internal'), false);
    assert.equal(isSafeExternalUrl('http://192.168.1.10/router'), false);
    assert.equal(isSafeExternalUrl('file:///etc/passwd'), false);
    assert.equal(isSafeExternalUrl('https://github.com/example/project'), true);
  });

  it('clamps pagination bounds safely', () => {
    assert.deepEqual(parsePagination(-5, 9999, 12, 50), { page: 1, limit: 50, skip: 0 });
    assert.deepEqual(parsePagination('abc', '0', 12, 50), { page: 1, limit: 12, skip: 0 });
    assert.deepEqual(parsePagination(3, 10, 12, 50), { page: 3, limit: 10, skip: 20 });
  });
});

describe('JWT Token Security', () => {
  it('separates access and refresh token types strictly', () => {
    const payload = { userId: '507f1f77bcf86cd799439011', role: 'innovator' as const, email: 'u@example.com' };
    const access = generateAccessToken(payload);
    const refresh = generateRefreshToken(payload);

    assert.equal(verifyAccessToken(access).userId, payload.userId);
    assert.equal(verifyRefreshToken(refresh).userId, payload.userId);
    assert.throws(() => verifyRefreshToken(access));
    assert.throws(() => verifyAccessToken(refresh));
  });

  it('hashes opaque tokens deterministically with SHA-256', () => {
    const raw = generateOpaqueToken(32);
    assert.equal(raw.length, 64);
    assert.equal(hashToken(raw).length, 64);
    assert.equal(hashToken(raw), hashToken(raw));
    assert.notEqual(hashToken(raw), raw);
  });
});
