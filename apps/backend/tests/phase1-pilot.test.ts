import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import http from 'http';
import { app } from '../src/app';
import { calculateRubricScore } from '../src/controllers/review.controller';
import { hasValidFileSignature } from '../src/utils/security.utils';
import { assignReviewersSchema, challengeSchema } from '../src/validators/challenge.validator';
import { submissionSchema } from '../src/validators/submission.validator';
import { generateAccessToken } from '../src/utils/jwt.utils';
import { DEFAULT_EVALUATION_RUBRIC, TECHNICAL_CATEGORIES } from '@oim/shared';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-value-at-least-32-chars';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-value-at-least-32-chars';

let server: http.Server;
let baseUrl = '';

const studentToken = generateAccessToken({
  userId: '507f1f77bcf86cd799439021',
  role: 'innovator',
  email: 'student.a@gmail.com',
  type: 'access'
});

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

describe('Phase 1 Rubric, Categories, Uploads & Submission Validation', () => {
  it('defines Phase 1 evaluation rubric weights summing to 100', () => {
    const total = DEFAULT_EVALUATION_RUBRIC.reduce((sum, item) => sum + item.weight, 0);
    assert.equal(total, 100);
    assert.ok(TECHNICAL_CATEGORIES.length >= 7);
  });

  it('computes exact weighted rubric scores (20/25/20/15/20)', () => {
    assert.equal(
      calculateRubricScore({
        problemUnderstanding: 100,
        technical: 100,
        innovation: 100,
        usabilityTesting: 100,
        documentationDemo: 100
      }),
      100
    );
    assert.equal(
      calculateRubricScore({
        problemUnderstanding: 80, // 16
        technical: 90,            // 22.5
        innovation: 70,           // 14
        usabilityTesting: 60,     // 9
        documentationDemo: 85     // 17
      }),
      78.5
    );
  });

  it('validates file magic bytes and rejects spoofed MIME types', () => {
    assert.equal(hasValidFileSignature(Buffer.from('%PDF-1.7 test'), 'application/pdf'), true);
    assert.equal(hasValidFileSignature(Buffer.from('MZfakeexecutable'), 'application/pdf'), false);
    assert.equal(hasValidFileSignature(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]), 'image/png'), true);
    assert.equal(hasValidFileSignature(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg'), true);
    assert.equal(hasValidFileSignature(Buffer.from([0x50, 0x4b, 0x03, 0x04]), 'application/zip'), true);
    assert.equal(hasValidFileSignature(Buffer.from('plain text'), 'application/zip'), false);
  });

  it('validates Phase 1 challenge fields and reviewer assignment schema', () => {
    const ch = challengeSchema.safeParse({
      title: 'Smart Campus Energy Dashboard',
      description: 'Build a real-time analytics platform for tracking campus electricity usage.',
      problemStatement: 'Colleges lack visibility into peak energy usage across buildings and labs.',
      expectedOutcome: 'Working full-stack app with CSV import, charts, and automated alerts.',
      eligibility: 'Open to students from any college or university in India.',
      participationType: 'both',
      category: 'fullstack',
      difficulty: 'medium',
      startDate: '2026-01-01T00:00:00Z',
      deadline: '2026-02-01T00:00:00Z'
    });
    assert.equal(ch.success, true);

    assert.equal(assignReviewersSchema.safeParse({ reviewerEmails: ['not-an-email'] }).success, false);
    assert.equal(assignReviewersSchema.safeParse({ reviewerEmails: ['reviewer@college.edu'] }).success, true);
  });

  it('accepts problemUnderstanding and proposedSolution in submissionSchema', () => {
    const parsed = submissionSchema.safeParse({
      challengeId: '507f1f77bcf86cd799439011',
      title: 'Campus Watt Tracker',
      description: 'Full-stack dashboard tracking real-time meter readings across campus.',
      problemUnderstanding: 'Energy waste spikes during off-hours when lab equipment stays on.',
      proposedSolution: 'Express + MongoDB ingestion API with React anomaly alerts.',
      githubUrl: 'https://github.com/student/campus-watt',
      techStack: 'TypeScript, React, Express, MongoDB'
    });
    assert.equal(parsed.success, true);
  });

  it('enforces authentication and role guards on reviewer assignment and resend verification', async () => {
    const unauthAssign = await fetch(`${baseUrl}/api/challenges/507f1f77bcf86cd799439011/reviewers`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewerEmails: ['rev@example.com'] })
    });
    assert.equal(unauthAssign.status, 401);

    const studentAssign = await fetch(`${baseUrl}/api/challenges/507f1f77bcf86cd799439011/reviewers`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reviewerEmails: ['rev@example.com'] })
    });
    assert.equal(studentAssign.status, 403);

    const unauthAssigned = await fetch(`${baseUrl}/api/challenges/my/assigned-reviews`);
    assert.equal(unauthAssigned.status, 401);

    const badResend = await fetch(`${baseUrl}/api/auth/resend-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'invalid-email' })
    });
    assert.equal(badResend.status, 400);
  });
});
