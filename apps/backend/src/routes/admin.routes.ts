/*
 * Purpose: Routing definitions for platform Admin actions.
 */

import { Router } from 'express';
import { authenticateJWT } from '../middleware/auth.middleware';
import { adminOnly } from '../middleware/role.middleware';
import {
  getUsers,
  verifyCompany,
  moderateChallenge,
  moderateSubmission,
  getPaymentsList,
  getPlatformAnalytics
} from '../controllers/admin.controller';

const router = Router();

router.use(authenticateJWT, adminOnly);

router.get('/users', getUsers);
router.post('/companies/:companyId/verify', verifyCompany);
router.post('/challenges/:challengeId/moderate', moderateChallenge);
router.post('/submissions/:submissionId/moderate', moderateSubmission);
router.get('/payments', getPaymentsList);
router.get('/analytics', getPlatformAnalytics);

export default router;
