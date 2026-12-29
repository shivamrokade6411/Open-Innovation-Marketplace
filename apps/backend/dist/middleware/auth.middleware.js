"use strict";
/*
 * Purpose: JWT authentication middleware.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.authenticateJWT = authenticateJWT;
exports.optionalAuth = optionalAuth;
exports.authenticateRefreshToken = authenticateRefreshToken;
const jsonwebtoken_1 = require("jsonwebtoken");
const errorHandler_middleware_1 = require("./errorHandler.middleware");
const jwt_utils_1 = require("../utils/jwt.utils");
function extractBearerToken(header) {
    if (!header) {
        return null;
    }
    const [scheme, token] = header.split(' ');
    return scheme === 'Bearer' && token ? token : null;
}
function authenticateJWT(req, _res, next) {
    const token = extractBearerToken(req.headers.authorization) || req.cookies?.accessToken;
    if (!token) {
        return next((0, errorHandler_middleware_1.unauthorized)('Authentication required'));
    }
    try {
        const decoded = (0, jwt_utils_1.verifyAccessToken)(token);
        req.user = { ...decoded, id: decoded.userId };
        return next();
    }
    catch (error) {
        if (error instanceof jsonwebtoken_1.TokenExpiredError) {
            return next(new errorHandler_middleware_1.AppError('Access token expired', 401, 'TOKEN_EXPIRED'));
        }
        return next((0, errorHandler_middleware_1.unauthorized)('Invalid or expired token'));
    }
}
function optionalAuth(req, _res, next) {
    const token = extractBearerToken(req.headers.authorization) || req.cookies?.accessToken;
    if (!token) {
        return next();
    }
    try {
        const decoded = (0, jwt_utils_1.verifyAccessToken)(token);
        req.user = { ...decoded, id: decoded.userId };
    }
    catch {
        // Proceed unauthenticated for optional auth routes
    }
    return next();
}
function authenticateRefreshToken(token) {
    try {
        return (0, jwt_utils_1.verifyRefreshToken)(token);
    }
    catch {
        throw (0, errorHandler_middleware_1.unauthorized)('Invalid refresh token');
    }
}
