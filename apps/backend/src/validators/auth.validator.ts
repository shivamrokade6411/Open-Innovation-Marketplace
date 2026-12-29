/*
 * Purpose: Auth and profile request validation schemas.
 * Public registration strictly allows only 'company' and 'innovator' roles.
 * Personal emails (e.g., Gmail) and students from any college/university are supported.
 */

import { z } from 'zod';
import { isHttpUrl } from '../utils/security.utils';

const safeUrl = z.string().trim().refine(isHttpUrl, 'URL must use http:// or https://').optional().or(z.literal(''));

const graduationYearSchema = z
  .union([z.coerce.number().int().min(1990, 'Invalid graduation year').max(2035, 'Invalid graduation year'), z.literal(''), z.null()])
  .transform((val) => (val === '' || val === null ? undefined : val))
  .optional();

export const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long')
  .max(128, 'Password must be at most 128 characters long');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(120),
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: strongPasswordSchema,
  role: z.enum(['company', 'innovator'], {
    errorMap: () => ({ message: 'Role must be either innovator or company' })
  }),
  college: z.string().trim().max(200).optional(),
  degree: z.string().trim().max(120).optional(),
  branch: z.string().trim().max(120).optional(),
  graduationYear: graduationYearSchema,
  location: z.string().trim().max(120).optional(),
  skills: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  companyName: z.string().trim().min(2).max(160).optional(),
  industry: z.string().trim().max(80).optional(),
  bio: z.string().trim().max(2000).optional(),
  github: safeUrl,
  linkedin: safeUrl,
  portfolioUrl: safeUrl
});

export const loginSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional().default(false)
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(10).optional()
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Invalid email address').toLowerCase()
});

export const resetPasswordSchema = z.object({
  token: z.string().trim().min(16, 'Invalid reset token'),
  password: strongPasswordSchema
});

export const verifyEmailSchema = z.object({
  token: z.string().trim().min(16, 'Invalid verification token')
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: strongPasswordSchema
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  avatar: safeUrl,
  avatarUrl: safeUrl,
  bio: z.string().trim().max(2000).optional(),
  college: z.string().trim().max(200).optional(),
  degree: z.string().trim().max(120).optional(),
  branch: z.string().trim().max(120).optional(),
  graduationYear: graduationYearSchema,
  skills: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  portfolioUrl: safeUrl,
  githubUrl: safeUrl,
  github: safeUrl,
  linkedin: safeUrl,
  location: z.string().trim().max(120).optional(),
  companyName: z.string().trim().min(2).max(160).optional(),
  industry: z.string().trim().max(80).optional(),
  website: safeUrl,
  size: z.enum(['startup', 'small', 'medium', 'large', 'enterprise']).optional()
});
