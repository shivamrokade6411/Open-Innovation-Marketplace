"use strict";
/*
 * Purpose: Authentication route declarations.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRouter = void 0;
const express_1 = require("express");
const auth_middleware_1 = require("../middleware/auth.middleware");
const rateLimiter_middleware_1 = require("../middleware/rateLimiter.middleware");
const validate_middleware_1 = require("../middleware/validate.middleware");
const auth_validator_1 = require("../validators/auth.validator");
const auth_controller_1 = require("../controllers/auth.controller");
exports.authRouter = (0, express_1.Router)();
exports.authRouter.post('/register', rateLimiter_middleware_1.authRateLimiter, (0, validate_middleware_1.validateBody)(auth_validator_1.registerSchema), auth_controller_1.register);
exports.authRouter.post('/login', rateLimiter_middleware_1.authRateLimiter, (0, validate_middleware_1.validateBody)(auth_validator_1.loginSchema), auth_controller_1.login);
exports.authRouter.post('/logout', auth_controller_1.logout);
exports.authRouter.post('/refresh-token', rateLimiter_middleware_1.refreshRateLimiter, auth_controller_1.refreshToken);
exports.authRouter.post('/forgot-password', rateLimiter_middleware_1.authRateLimiter, (0, validate_middleware_1.validateBody)(auth_validator_1.forgotPasswordSchema), auth_controller_1.forgotPassword);
exports.authRouter.post('/reset-password', rateLimiter_middleware_1.authRateLimiter, (0, validate_middleware_1.validateBody)(auth_validator_1.resetPasswordSchema), auth_controller_1.resetPassword);
exports.authRouter.post('/change-password', auth_middleware_1.authenticateJWT, rateLimiter_middleware_1.authRateLimiter, (0, validate_middleware_1.validateBody)(auth_validator_1.changePasswordSchema), auth_controller_1.changePassword);
exports.authRouter.post('/resend-verification', rateLimiter_middleware_1.authRateLimiter, (0, validate_middleware_1.validateBody)(auth_validator_1.forgotPasswordSchema), auth_controller_1.resendVerification);
exports.authRouter.get('/verify-email/:token', rateLimiter_middleware_1.authRateLimiter, auth_controller_1.verifyEmail);
exports.authRouter.get('/me', auth_middleware_1.authenticateJWT, auth_controller_1.getMe);
exports.authRouter.get('/socket-token', auth_middleware_1.authenticateJWT, auth_controller_1.getSocketToken);
exports.authRouter.put('/me', auth_middleware_1.authenticateJWT, (0, validate_middleware_1.validateBody)(auth_validator_1.updateProfileSchema), auth_controller_1.updateProfile);
exports.authRouter.put('/profile', auth_middleware_1.authenticateJWT, (0, validate_middleware_1.validateBody)(auth_validator_1.updateProfileSchema), auth_controller_1.updateProfile);
exports.authRouter.get('/users/:id', auth_controller_1.getUserProfileById);
