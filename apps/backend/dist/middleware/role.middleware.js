"use strict";
/*
 * Purpose: Role-based authorization guards.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.companyOrAdmin = exports.innovatorOnly = exports.companyOnly = exports.adminOnly = void 0;
exports.authorize = authorize;
const errorHandler_middleware_1 = require("./errorHandler.middleware");
function authorize(...roles) {
    return (req, _res, next) => {
        if (!req.user) {
            return next((0, errorHandler_middleware_1.unauthorized)('Authentication required'));
        }
        if (!roles.includes(req.user.role)) {
            return next((0, errorHandler_middleware_1.forbidden)(`Access denied for role ${req.user.role}`));
        }
        return next();
    };
}
exports.adminOnly = authorize('admin');
exports.companyOnly = authorize('company');
exports.innovatorOnly = authorize('innovator');
exports.companyOrAdmin = authorize('company', 'admin');
