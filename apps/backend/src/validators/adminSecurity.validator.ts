/*
 * Purpose: Zod validation schemas for Admin Security Center query parameters, params, and actions.
 */

import { z } from 'zod';
import mongoose from 'mongoose';

const objectIdString = z.string().trim().refine((v) => mongoose.isValidObjectId(v), 'Invalid identifier');

const isoDateParam = z
  .string()
  .trim()
  .optional()
  .refine((v) => !v || !Number.isNaN(Date.parse(v)), 'Invalid date format');

export const securityActivityQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().trim().max(120).optional(),
  role: z.enum(['admin', 'company', 'innovator', 'unknown', 'all']).optional(),
  eventType: z
    .enum([
      'login_success',
      'login_failed',
      'logout',
      'session_expired',
      'session_revoked',
      'suspicious_login',
      'all'
    ])
    .optional(),
  result: z.enum(['success', 'failure', 'revoked', 'expired', 'alert', 'all']).optional(),
  severity: z.enum(['info', 'warning', 'critical', 'all']).optional(),
  from: isoDateParam,
  to: isoDateParam
});

export const securitySessionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  status: z.enum(['active', 'logged_out', 'expired', 'revoked', 'all']).optional().default('active'),
  role: z.enum(['admin', 'company', 'innovator', 'all']).optional(),
  search: z.string().trim().max(120).optional()
});

export const securityAuditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10000).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  action: z
    .enum([
      'view_security_overview',
      'view_login_activity',
      'view_sessions',
      'revoke_session',
      'revoke_all_user_sessions',
      'all'
    ])
    .optional()
});

export const activityIdParamsSchema = z.object({
  id: objectIdString
});

export const sessionIdParamsSchema = z.object({
  sessionId: objectIdString
});

export const revokeSessionBodySchema = z.object({
  reason: z.string().trim().min(2).max(200).optional().default('revoked_by_admin'),
  confirmSelfRevoke: z.boolean().optional().default(false)
});
