"use strict";
/*
 * Purpose: Zod validation middleware for body, query, and params.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateBody = validateBody;
exports.validateQuery = validateQuery;
exports.validateParams = validateParams;
const errorHandler_middleware_1 = require("./errorHandler.middleware");
function formatIssues(error) {
    return error.issues
        .map((issue) => (issue.path.length > 0 ? `${issue.path.join('.')}: ${issue.message}` : issue.message))
        .join(', ');
}
function validateBody(schema) {
    return (req, _res, next) => {
        const result = schema.safeParse(req.body);
        if (!result.success) {
            return next((0, errorHandler_middleware_1.validationError)(formatIssues(result.error)));
        }
        req.body = result.data;
        return next();
    };
}
function validateQuery(schema) {
    return (req, _res, next) => {
        const result = schema.safeParse(req.query);
        if (!result.success) {
            return next((0, errorHandler_middleware_1.validationError)(formatIssues(result.error)));
        }
        req.query = result.data;
        return next();
    };
}
function validateParams(schema) {
    return (req, _res, next) => {
        const result = schema.safeParse(req.params);
        if (!result.success) {
            return next((0, errorHandler_middleware_1.validationError)(formatIssues(result.error)));
        }
        req.params = result.data;
        return next();
    };
}
