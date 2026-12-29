/*
 * Purpose: Challenge route declarations.
 */

import { Router } from 'express';
import { authenticateJWT, optionalAuth } from '../middleware/auth.middleware';
import { companyOnly, companyOrAdmin } from '../middleware/role.middleware';
import {
  assignReviewers,
  closeChallenge,
  createChallenge,
  deleteChallenge,
  getAssignedReviewChallenges,
  getChallengeAnalytics,
  getChallengeById,
  getChallenges,
  getChallengeSubmissions,
  getMyPostedChallenges,
  publishChallenge,
  updateChallenge
} from '../controllers/challenge.controller';

export const challengeRouter = Router();

challengeRouter.get('/', optionalAuth, getChallenges);
challengeRouter.post('/', authenticateJWT, companyOnly, createChallenge);
challengeRouter.get('/my/posted', authenticateJWT, companyOnly, getMyPostedChallenges);
challengeRouter.get('/my/assigned-reviews', authenticateJWT, getAssignedReviewChallenges);
challengeRouter.get('/:id', optionalAuth, getChallengeById);
challengeRouter.put('/:id', authenticateJWT, companyOrAdmin, updateChallenge);
challengeRouter.delete('/:id', authenticateJWT, companyOrAdmin, deleteChallenge);
challengeRouter.post('/:id/publish', authenticateJWT, companyOrAdmin, publishChallenge);
challengeRouter.post('/:id/close', authenticateJWT, companyOrAdmin, closeChallenge);
challengeRouter.put('/:id/reviewers', authenticateJWT, companyOrAdmin, assignReviewers);
challengeRouter.get('/:id/submissions', authenticateJWT, getChallengeSubmissions);
challengeRouter.get('/:id/analytics', authenticateJWT, companyOrAdmin, getChallengeAnalytics);
