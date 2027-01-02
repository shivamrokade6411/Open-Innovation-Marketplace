/*
 * Purpose: Routing definitions for platform Admin actions.
 */

import { Router } from 'express';
import { authenticateJWT } from '../middleware/auth.middleware';
import { adminOnly } from '../middleware/role.middleware';
import { adminSecurityRateLimiter } from '../middleware/rateLimiter.middleware';
import { validateBody, validateParams, validateQuery } from '../middleware/validate.middleware';
import {
  getUsers,
  verifyCompany,
  moderateChallenge,
  moderateSubmission,
  getPaymentsList,
  getPlatformAnalytics
} from '../controllers/admin.controller';
import {
  getAdminAuditLogs,
  getLoginActivity,
  getLoginActivityById,
  getSecurityEvents,
  getSecurityOverview,
  getSessions,
  revokeSession
} from '../controllers/adminSecurity.controller';
import {
  activityIdParamsSchema,
  revokeSessionBodySchema,
  securityActivityQuerySchema,
  securityAuditQuerySchema,
  securitySessionsQuerySchema,
  sessionIdParamsSchema
} from '../validators/adminSecurity.validator';

const router = Router();

router.use(authenticateJWT, adminOnly);

router.get('/users', getUsers);
router.post('/companies/:companyId/verify', verifyCompany);
router.post('/challenges/:challengeId/moderate', moderateChallenge);
router.post('/submissions/:submissionId/moderate', moderateSubmission);
router.get('/payments', getPaymentsList);
router.get('/analytics', getPlatformAnalytics);

// Admin Security Center endpoints (strictly admin-only + rate limited + Zod validated)
router.get('/security/overview', adminSecurityRateLimiter, getSecurityOverview);
router.get(
  '/security/login-activity',
  adminSecurityRateLimiter,
  validateQuery(securityActivityQuerySchema),
  getLoginActivity
);
router.get(
  '/security/login-activity/:id',
  adminSecurityRateLimiter,
  validateParams(activityIdParamsSchema),
  getLoginActivityById
);
router.get(
  '/security/sessions',
  adminSecurityRateLimiter,
  validateQuery(securitySessionsQuerySchema),
  getSessions
);
router.post(
  '/security/sessions/:sessionId/revoke',
  adminSecurityRateLimiter,
  validateParams(sessionIdParamsSchema),
  validateBody(revokeSessionBodySchema),
  revokeSession
);
router.get(
  '/security/events',
  adminSecurityRateLimiter,
  validateQuery(securityActivityQuerySchema),
  getSecurityEvents
);
router.get(
  '/security/audit-logs',
  adminSecurityRateLimiter,
  validateQuery(securityAuditQuerySchema),
  getAdminAuditLogs
);

export default router;
