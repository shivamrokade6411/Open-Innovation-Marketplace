/*
 * Purpose: Authentication route declarations.
 */

import { Router } from 'express';
import { authenticateJWT } from '../middleware/auth.middleware';
import { authRateLimiter, refreshRateLimiter } from '../middleware/rateLimiter.middleware';
import { validateBody } from '../middleware/validate.middleware';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema
} from '../validators/auth.validator';
import {
  changePassword,
  forgotPassword,
  getMe,
  getSocketToken,
  getUserProfileById,
  login,
  logout,
  refreshToken,
  register,
  resendVerification,
  resetPassword,
  updateProfile,
  verifyEmail
} from '../controllers/auth.controller';

export const authRouter = Router();

authRouter.post('/register', authRateLimiter, validateBody(registerSchema), register);
authRouter.post('/login', authRateLimiter, validateBody(loginSchema), login);
authRouter.post('/logout', logout);
authRouter.post('/refresh-token', refreshRateLimiter, refreshToken);
authRouter.post('/forgot-password', authRateLimiter, validateBody(forgotPasswordSchema), forgotPassword);
authRouter.post('/reset-password', authRateLimiter, validateBody(resetPasswordSchema), resetPassword);
authRouter.post('/change-password', authenticateJWT, authRateLimiter, validateBody(changePasswordSchema), changePassword);
authRouter.post('/resend-verification', authRateLimiter, validateBody(forgotPasswordSchema), resendVerification);
authRouter.get('/verify-email/:token', authRateLimiter, verifyEmail);
authRouter.get('/me', authenticateJWT, getMe);
authRouter.get('/socket-token', authenticateJWT, getSocketToken);
authRouter.put('/me', authenticateJWT, validateBody(updateProfileSchema), updateProfile);
authRouter.put('/profile', authenticateJWT, validateBody(updateProfileSchema), updateProfile);
authRouter.get('/users/:id', getUserProfileById);
