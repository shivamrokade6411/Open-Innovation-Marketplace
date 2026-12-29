/*
 * Purpose: Expert Mentor Feedback API routes (authenticated).
 */

import { Router } from 'express';
import { authenticateJWT } from '../middleware/auth.middleware';
import { getFeedback, createFeedback, updateFeedback, deleteFeedback } from '../controllers/feedback.controller';

const router = Router();

router.get('/submissions/:submissionId/feedback', authenticateJWT, getFeedback);
router.post('/submissions/:submissionId/feedback', authenticateJWT, createFeedback);
router.patch('/submissions/:submissionId/feedback/:feedbackId', authenticateJWT, updateFeedback);
router.delete('/submissions/:submissionId/feedback/:feedbackId', authenticateJWT, deleteFeedback);

export default router;
