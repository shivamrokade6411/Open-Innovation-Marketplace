/*
 * Purpose: Express application bootstrap.
 */

import 'express-async-errors';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { globalRateLimiter } from './middleware/rateLimiter.middleware';
import { errorHandler, notFound } from './middleware/errorHandler.middleware';
import { authRouter } from './routes/auth.routes';
import { challengeRouter } from './routes/challenge.routes';
import { submissionRouter } from './routes/submission.routes';
import feedbackRouter from './routes/feedback.routes';
import gradingRouter from './routes/grading.routes';
import certificateRouter from './routes/certificate.routes';
import { companyRouter } from './routes/company.routes';
import { teamRouter } from './routes/team.routes';
import { workspaceRouter } from './routes/workspace.routes';
import { reviewRouter } from './routes/review.routes';
import { dashboardRouter } from './routes/dashboard.routes';
import { notificationRouter } from './routes/notification.routes';
import { messagesRouter } from './routes/messages.routes';
import hiringRouter from './routes/hiring.routes';
import paymentRouter from './routes/payment.routes';
import blogRouter from './routes/blog.routes';
import adminRouter from './routes/admin.routes';
import {
  getPlatformStats,
  getLeaderboard,
  getCompanyDashboardStats,
  getInnovatorStats
} from './controllers/analytics.controller';
import { authenticateJWT } from './middleware/auth.middleware';
import { companyOnly } from './middleware/role.middleware';
import { isRedisAvailable } from './config/redis';
import { isOpenAIConfigured } from './config/openai';
import { isEmailConfigured } from './config/email';
import mongoose from 'mongoose';

export const app = express();

app.set('trust proxy', 1);

export function getAllowedOrigins(): string[] {
  const raw = (process.env.FRONTEND_URL ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
  if (raw.length > 0) return raw;
  return process.env.NODE_ENV === 'production' ? [] : ['http://localhost:3000', 'http://127.0.0.1:3000'];
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
  })
);
app.use(
  cors({
    origin(origin, callback) {
      const allowed = getAllowedOrigins();
      // Allow same-origin / server-to-server / curl requests with no Origin header
      if (!origin) return callback(null, true);
      if (allowed.includes(origin.replace(/\/+$/, ''))) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true
  })
);
app.use(compression());
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());
app.use(globalRateLimiter);

app.get('/api/health', (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  res.status(dbReady ? 200 : 503).json({
    success: dbReady,
    message: dbReady ? 'OK' : 'Database disconnected',
    data: {
      status: dbReady ? 'healthy' : 'degraded',
      database: dbReady ? 'connected' : 'disconnected',
      redis: isRedisAvailable() ? 'connected' : 'unavailable',
      integrations: {
        ai: isOpenAIConfigured(),
        email: isEmailConfigured(),
        payments: false
      }
    }
  });
});

app.get('/api/platform-stats', getPlatformStats);
app.get('/api/leaderboard', getLeaderboard);
app.get('/api/companies/dashboard-stats', authenticateJWT, companyOnly, getCompanyDashboardStats);
app.get('/api/innovators/stats', authenticateJWT, getInnovatorStats);

app.use('/api/auth', authRouter);
app.use('/api/challenges', challengeRouter);
app.use('/api/submissions', submissionRouter);
app.use('/api/companies', companyRouter);
app.use('/api/teams', teamRouter);
app.use('/api/workspaces', workspaceRouter);
app.use('/api/dashboards', dashboardRouter);
app.use('/api/notifications', notificationRouter);
app.use('/api/messages', messagesRouter);
app.use('/api/hiring', hiringRouter);
app.use('/api/payments', paymentRouter);
app.use('/api/blog', blogRouter);
app.use('/api/admin', adminRouter);
app.use('/api', feedbackRouter);
app.use('/api', gradingRouter);
app.use('/api', certificateRouter);
app.use('/api', reviewRouter);

app.use((_req, _res, next) => {
  next(notFound('API endpoint not found'));
});

app.use(errorHandler);
