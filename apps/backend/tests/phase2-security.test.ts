import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isEmailVerificationRequired } from '../src/controllers/auth.controller';
import { DEFAULT_EVALUATION_RUBRIC, TECHNICAL_CATEGORIES } from '@oim/shared';

describe('Phase 2 Auth, Shared Runtime Exports & Security Helpers', () => {
  it('exports runtime constants cleanly from @oim/shared', () => {
    assert.ok(Array.isArray(DEFAULT_EVALUATION_RUBRIC));
    assert.equal(DEFAULT_EVALUATION_RUBRIC.reduce((sum, r) => sum + r.weight, 0), 100);
    assert.ok(Array.isArray(TECHNICAL_CATEGORIES));
    assert.ok(TECHNICAL_CATEGORIES.length >= 7);
  });

  it('enforces email verification only when SMTP is configured or explicitly required', () => {
    const prevEnv = process.env.NODE_ENV;
    const prevFlag = process.env.REQUIRE_EMAIL_VERIFICATION;
    const prevHost = process.env.SMTP_HOST;
    const prevUser = process.env.SMTP_USER;
    const prevPass = process.env.SMTP_PASS;

    try {
      process.env.NODE_ENV = 'production';
      delete process.env.REQUIRE_EMAIL_VERIFICATION;
      delete process.env.SMTP_HOST;
      delete process.env.SMTP_USER;
      delete process.env.SMTP_PASS;
      assert.equal(isEmailVerificationRequired(), false);

      process.env.SMTP_HOST = 'smtp.example.com';
      process.env.SMTP_USER = 'user@example.com';
      process.env.SMTP_PASS = 'secret';
      assert.equal(isEmailVerificationRequired(), true);

      delete process.env.SMTP_HOST;
      process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
      assert.equal(isEmailVerificationRequired(), true);

      process.env.REQUIRE_EMAIL_VERIFICATION = 'false';
      assert.equal(isEmailVerificationRequired(), false);
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevFlag === undefined) delete process.env.REQUIRE_EMAIL_VERIFICATION;
      else process.env.REQUIRE_EMAIL_VERIFICATION = prevFlag;
      if (prevHost === undefined) delete process.env.SMTP_HOST;
      else process.env.SMTP_HOST = prevHost;
      if (prevUser === undefined) delete process.env.SMTP_USER;
      else process.env.SMTP_USER = prevUser;
      if (prevPass === undefined) delete process.env.SMTP_PASS;
      else process.env.SMTP_PASS = prevPass;
    }
  });
});
