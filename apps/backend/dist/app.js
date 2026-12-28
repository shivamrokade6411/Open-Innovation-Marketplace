"use strict";
/*
 * Purpose: Express application bootstrap.
 * Author: Copilot
 * Date: 2026-06-28
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
require("express-async-errors");
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const cors_1 = __importDefault(require("cors"));
const compression_1 = __importDefault(require("compression"));
const morgan_1 = __importDefault(require("morgan"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const rateLimiter_middleware_1 = require("./middleware/rateLimiter.middleware");
const errorHandler_middleware_1 = require("./middleware/errorHandler.middleware");
const auth_routes_1 = require("./routes/auth.routes");
const challenge_routes_1 = require("./routes/challenge.routes");
const submission_routes_1 = require("./routes/submission.routes");
const feedback_routes_1 = __importDefault(require("./routes/feedback.routes"));
const grading_routes_1 = __importDefault(require("./routes/grading.routes"));
const certificate_routes_1 = __importDefault(require("./routes/certificate.routes"));
const company_routes_1 = require("./routes/company.routes");
const team_routes_1 = require("./routes/team.routes");
const workspace_routes_1 = require("./routes/workspace.routes");
const review_routes_1 = require("./routes/review.routes");
const dashboard_routes_1 = require("./routes/dashboard.routes");
const hiring_routes_1 = __importDefault(require("./routes/hiring.routes"));
const payment_routes_1 = __importDefault(require("./routes/payment.routes"));
const blog_routes_1 = __importDefault(require("./routes/blog.routes"));
const admin_routes_1 = __importDefault(require("./routes/admin.routes"));
const analytics_controller_1 = require("./controllers/analytics.controller");
const auth_middleware_1 = require("./middleware/auth.middleware");
const role_middleware_1 = require("./middleware/role.middleware");
exports.app = (0, express_1.default)();
exports.app.set('trust proxy', 1);
const allowedOrigins = (process.env.FRONTEND_URL ?? '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);
exports.app.use((0, helmet_1.default)({ contentSecurityPolicy: false }));
exports.app.use((0, cors_1.default)({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true
}));
exports.app.use((0, compression_1.default)());
exports.app.use((0, morgan_1.default)('combined'));
exports.app.use(express_1.default.json({ limit: '10mb' }));
exports.app.use(express_1.default.urlencoded({ extended: true }));
exports.app.use((0, cookie_parser_1.default)());
exports.app.use(rateLimiter_middleware_1.globalRateLimiter);
exports.app.get('/api/health', (_req, res) => {
    res.status(200).json({ success: true, message: 'OK', data: { status: 'healthy' } });
});
exports.app.get('/api/platform-stats', analytics_controller_1.getPlatformStats);
exports.app.get('/api/leaderboard', analytics_controller_1.getLeaderboard);
exports.app.get('/api/companies/dashboard-stats', auth_middleware_1.authenticateJWT, role_middleware_1.companyOnly, analytics_controller_1.getCompanyDashboardStats);
exports.app.get('/api/innovators/stats', auth_middleware_1.authenticateJWT, analytics_controller_1.getInnovatorStats);
exports.app.use('/api/auth', auth_routes_1.authRouter);
exports.app.use('/api/challenges', challenge_routes_1.challengeRouter);
exports.app.use('/api/submissions', submission_routes_1.submissionRouter);
exports.app.use('/api/companies', company_routes_1.companyRouter);
exports.app.use('/api/teams', team_routes_1.teamRouter);
exports.app.use('/api/workspaces', workspace_routes_1.workspaceRouter);
exports.app.use('/api/dashboards', dashboard_routes_1.dashboardRouter);
exports.app.use('/api/hiring', hiring_routes_1.default);
exports.app.use('/api/payments', payment_routes_1.default);
exports.app.use('/api/blog', blog_routes_1.default);
exports.app.use('/api/admin', admin_routes_1.default);
exports.app.use('/api', feedback_routes_1.default);
exports.app.use('/api', grading_routes_1.default);
exports.app.use('/api', certificate_routes_1.default);
exports.app.use('/api', review_routes_1.reviewRouter);
exports.app.use(errorHandler_middleware_1.errorHandler);
