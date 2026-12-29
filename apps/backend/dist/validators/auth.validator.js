"use strict";
/*
 * Purpose: Auth and profile request validation schemas.
 * Public registration strictly allows only 'company' and 'innovator' roles.
 * Personal emails (e.g., Gmail) and students from any college/university are supported.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateProfileSchema = exports.changePasswordSchema = exports.verifyEmailSchema = exports.resetPasswordSchema = exports.forgotPasswordSchema = exports.refreshTokenSchema = exports.loginSchema = exports.registerSchema = exports.strongPasswordSchema = void 0;
const zod_1 = require("zod");
const security_utils_1 = require("../utils/security.utils");
const safeUrl = zod_1.z.string().trim().refine(security_utils_1.isHttpUrl, 'URL must use http:// or https://').optional().or(zod_1.z.literal(''));
const graduationYearSchema = zod_1.z
    .union([zod_1.z.coerce.number().int().min(1990, 'Invalid graduation year').max(2035, 'Invalid graduation year'), zod_1.z.literal(''), zod_1.z.null()])
    .transform((val) => (val === '' || val === null ? undefined : val))
    .optional();
exports.strongPasswordSchema = zod_1.z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(128, 'Password must be at most 128 characters long');
exports.registerSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
    email: zod_1.z.string().trim().email('Invalid email address').toLowerCase(),
    password: exports.strongPasswordSchema,
    role: zod_1.z.enum(['company', 'innovator'], {
        errorMap: () => ({ message: 'Role must be either innovator or company' })
    }),
    college: zod_1.z.string().trim().max(200).optional(),
    degree: zod_1.z.string().trim().max(120).optional(),
    branch: zod_1.z.string().trim().max(120).optional(),
    graduationYear: graduationYearSchema,
    location: zod_1.z.string().trim().max(120).optional(),
    skills: zod_1.z.array(zod_1.z.string().trim().min(1).max(60)).max(30).optional(),
    companyName: zod_1.z.string().trim().min(2).max(160).optional(),
    industry: zod_1.z.string().trim().max(80).optional(),
    bio: zod_1.z.string().trim().max(2000).optional(),
    github: safeUrl,
    linkedin: safeUrl,
    portfolioUrl: safeUrl
});
exports.loginSchema = zod_1.z.object({
    email: zod_1.z.string().trim().email('Invalid email address').toLowerCase(),
    password: zod_1.z.string().min(1, 'Password is required'),
    rememberMe: zod_1.z.boolean().optional().default(false)
});
exports.refreshTokenSchema = zod_1.z.object({
    refreshToken: zod_1.z.string().min(10).optional()
});
exports.forgotPasswordSchema = zod_1.z.object({
    email: zod_1.z.string().trim().email('Invalid email address').toLowerCase()
});
exports.resetPasswordSchema = zod_1.z.object({
    token: zod_1.z.string().trim().min(16, 'Invalid reset token'),
    password: exports.strongPasswordSchema
});
exports.verifyEmailSchema = zod_1.z.object({
    token: zod_1.z.string().trim().min(16, 'Invalid verification token')
});
exports.changePasswordSchema = zod_1.z.object({
    currentPassword: zod_1.z.string().min(1, 'Current password is required'),
    newPassword: exports.strongPasswordSchema
});
exports.updateProfileSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(120).optional(),
    avatar: safeUrl,
    avatarUrl: safeUrl,
    bio: zod_1.z.string().trim().max(2000).optional(),
    college: zod_1.z.string().trim().max(200).optional(),
    degree: zod_1.z.string().trim().max(120).optional(),
    branch: zod_1.z.string().trim().max(120).optional(),
    graduationYear: graduationYearSchema,
    skills: zod_1.z.array(zod_1.z.string().trim().min(1).max(60)).max(30).optional(),
    portfolioUrl: safeUrl,
    githubUrl: safeUrl,
    github: safeUrl,
    linkedin: safeUrl,
    location: zod_1.z.string().trim().max(120).optional(),
    companyName: zod_1.z.string().trim().min(2).max(160).optional(),
    industry: zod_1.z.string().trim().max(80).optional(),
    website: safeUrl,
    size: zod_1.z.enum(['startup', 'small', 'medium', 'large', 'enterprise']).optional()
});
