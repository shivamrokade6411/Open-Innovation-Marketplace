"use strict";
/*
 * Purpose: Express application bootstrap.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = void 0;
exports.getAllowedOrigins = getAllowedOrigins;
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
const notification_routes_1 = require("./routes/notification.routes");
const messages_routes_1 = require("./routes/messages.routes");
const hiring_routes_1 = __importDefault(require("./routes/hiring.routes"));
const payment_routes_1 = __importDefault(require("./routes/payment.routes"));
const blog_routes_1 = __importDefault(require("./routes/blog.routes"));
const admin_routes_1 = __importDefault(require("./routes/admin.routes"));
const analytics_controller_1 = require("./controllers/analytics.controller");
const auth_middleware_1 = require("./middleware/auth.middleware");
const role_middleware_1 = require("./middleware/role.middleware");
const redis_1 = require("./config/redis");
const openai_1 = require("./config/openai");
const email_1 = require("./config/email");
const mongoose_1 = __importDefault(require("mongoose"));
exports.app = (0, express_1.default)();
exports.app.set('trust proxy', 1);
function getAllowedOrigins() {
    const raw = (process.env.FRONTEND_URL ?? '')
        .split(',')
        .map((origin) => origin.trim().replace(/\/+$/, ''))
        .filter(Boolean);
    if (raw.length > 0)
        return raw;
    return process.env.NODE_ENV === 'production' ? [] : ['http://localhost:3000', 'http://127.0.0.1:3000'];
}
exports.app.use((0, helmet_1.default)({
    crossOriginResourcePolicy: { policy: 'cross-origin' }
}));
exports.app.use((0, cors_1.default)({
    origin(origin, callback) {
        const allowed = getAllowedOrigins();
        // Allow same-origin / server-to-server / curl requests with no Origin header
        if (!origin)
            return callback(null, true);
        if (allowed.includes(origin.replace(/\/+$/, ''))) {
            return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true
}));
exports.app.use((0, compression_1.default)());
if (process.env.NODE_ENV !== 'test') {
    exports.app.use((0, morgan_1.default)(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
}
exports.app.use(express_1.default.json({ limit: '2mb' }));
exports.app.use(express_1.default.urlencoded({ extended: true, limit: '2mb' }));
exports.app.use((0, cookie_parser_1.default)());
exports.app.use(rateLimiter_middleware_1.globalRateLimiter);
exports.app.get('/api/health', (_req, res) => {
    const dbReady = mongoose_1.default.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
        success: dbReady,
        message: dbReady ? 'OK' : 'Database disconnected',
        data: {
            status: dbReady ? 'healthy' : 'degraded',
            database: dbReady ? 'connected' : 'disconnected',
            redis: (0, redis_1.isRedisAvailable)() ? 'connected' : 'unavailable',
            integrations: {
                ai: (0, openai_1.isOpenAIConfigured)(),
                email: (0, email_1.isEmailConfigured)(),
                payments: false
            }
        }
    });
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
exports.app.use('/api/notifications', notification_routes_1.notificationRouter);
exports.app.use('/api/messages', messages_routes_1.messagesRouter);
exports.app.use('/api/hiring', hiring_routes_1.default);
exports.app.use('/api/payments', payment_routes_1.default);
exports.app.use('/api/blog', blog_routes_1.default);
exports.app.use('/api/admin', admin_routes_1.default);
exports.app.use('/api', feedback_routes_1.default);
exports.app.use('/api', grading_routes_1.default);
exports.app.use('/api', certificate_routes_1.default);
exports.app.use('/api', review_routes_1.reviewRouter);
exports.app.use((_req, _res, next) => {
    next((0, errorHandler_middleware_1.notFound)('API endpoint not found'));
});
exports.app.use(errorHandler_middleware_1.errorHandler);
