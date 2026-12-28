/*
 * Purpose: Express application bootstrap.
 * Author: Copilot
 * Date: 2026-06-28
 */

import 'express-async-errors';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { globalRateLimiter } from './middleware/rateLimiter.middleware';
import { errorHandler } from './middleware/errorHandler.middleware';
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
import hiringRouter from './routes/hiring.routes';
import paymentRouter from './routes/payment.routes';
import blogRouter from './routes/blog.routes';
import adminRouter from './routes/admin.routes';
import { getPlatformStats, getLeaderboard, getCompanyDashboardStats, getInnovatorStats } from './controllers/analytics.controller';
import { authenticateJWT } from './middleware/auth.middleware';
import { companyOnly } from './middleware/role.middleware';

export const app = express();

app.set('trust proxy', 1);

const allowedOrigins = (process.env.FRONTEND_URL ?? '')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(helmet({ contentSecurityPolicy: false }));
app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true
  })
);
app.use(compression());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(globalRateLimiter);

app.get('/api/health', (_req, res) => {
  res.status(200).json({ success: true, message: 'OK', data: { status: 'healthy' } });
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
app.use('/api/hiring', hiringRouter);
app.use('/api/payments', paymentRouter);
app.use('/api/blog', blogRouter);
app.use('/api/admin', adminRouter);
app.use('/api', feedbackRouter);
app.use('/api', gradingRouter);
app.use('/api', certificateRouter);
app.use('/api', reviewRouter);

app.use(errorHandler);
