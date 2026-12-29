/*
 * Purpose: Dashboard routing declarations.
 */

import { Router } from 'express';
import { authenticateJWT } from '../middleware/auth.middleware';
import {
  getCompanyDashboard,
  getParticipantDashboard,
  getSavedChallengeStatus,
  toggleSaveChallenge
} from '../controllers/dashboard.controller';

export const dashboardRouter = Router();

dashboardRouter.get('/participant', authenticateJWT, getParticipantDashboard);
dashboardRouter.get('/company', authenticateJWT, getCompanyDashboard);
dashboardRouter.get('/challenges/:challengeId/save', authenticateJWT, getSavedChallengeStatus);
dashboardRouter.post('/challenges/:challengeId/save', authenticateJWT, toggleSaveChallenge);
