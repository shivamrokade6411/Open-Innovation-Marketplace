/*
 * Purpose: Advisory AI-assisted submission feedback API routes.
 * Note: Static routes (/grading/submissions) MUST come before param routes (/grading/:id).
 */

import { Router } from 'express';
import { authenticateJWT } from '../middleware/auth.middleware';
import { companyOrAdmin } from '../middleware/role.middleware';
import { aiRateLimiter } from '../middleware/rateLimiter.middleware';
import {
  gradeSubmission,
  getGradingResult,
  getGradingStats,
  submitSandboxGrading,
  overrideScore,
  getGradingSubmissions
} from '../controllers/grading.controller';

const router = Router();

router.post('/grading/submit', authenticateJWT, submitSandboxGrading);
router.get('/grading/submissions', authenticateJWT, companyOrAdmin, getGradingSubmissions);
router.post('/grading/:submissionId/override', authenticateJWT, companyOrAdmin, overrideScore);
router.get('/grading/:id', authenticateJWT, getGradingResult);

router.post('/submissions/:submissionId/grade', authenticateJWT, aiRateLimiter, gradeSubmission);
router.get('/submissions/:submissionId/grade', authenticateJWT, getGradingResult);
router.get('/challenges/:challengeId/grading-stats', authenticateJWT, companyOrAdmin, getGradingStats);

export default router;
