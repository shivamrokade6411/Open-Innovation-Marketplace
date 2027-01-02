/*
 * Purpose: Authentication controller for account lifecycle, cookie-based JWT auth,
 * token rotation, email verification, and password reset.
 */

import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import type { CookieOptions, Request, Response } from 'express';
import { User } from '../models/User.model';
import { Company } from '../models/Company.model';
import { Submission } from '../models/Submission.model';
import { InnovatorProfile } from '../models/InnovatorProfile.model';
import { isEmailConfigured, sendTransactionalEmail } from '../config/email';
import { AppError, unauthorized, validationError } from '../middleware/errorHandler.middleware';
import { generateAccessToken, generateOpaqueToken, generateRefreshToken, hashToken, verifyRefreshToken } from '../utils/jwt.utils';
import { escapeRegex } from '../utils/security.utils';
import { parseDurationToMs } from '../utils/userAgent.utils';
import {
  allocateSessionId,
  createSessionAndRecordLogin,
  recordFailedLogin,
  recordLogout,
  revokeAllUserSessions,
  rotateSessionOnRefresh
} from '../services/security.service';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshTokenSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema
} from '../validators/auth.validator';

const MAX_ACTIVE_SESSIONS = 5;
const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function getCookieBaseOptions(): CookieOptions {
  const isProduction = process.env.NODE_ENV === 'production';
  const sameSite: CookieOptions['sameSite'] =
    (process.env.COOKIE_SAME_SITE as CookieOptions['sameSite']) || (isProduction ? 'none' : 'lax');
  return {
    httpOnly: true,
    secure: isProduction || sameSite === 'none',
    sameSite,
    path: '/'
  };
}

function getRefreshSessionTtlMs(rememberMe = false): number {
  if (rememberMe) return 30 * 24 * 60 * 60 * 1000;
  return parseDurationToMs(process.env.JWT_REFRESH_EXPIRY, 7 * 24 * 60 * 60 * 1000);
}

function createAuthTokens(userId: string, role: 'admin' | 'company' | 'innovator', email: string, sid?: string) {
  const payload = { userId, role, email, ...(sid ? { sid } : {}) };
  return {
    accessToken: generateAccessToken({ ...payload, type: 'access' }),
    refreshToken: generateRefreshToken({ ...payload, type: 'refresh' })
  };
}

function setAuthCookies(res: Response, tokens: { accessToken: string; refreshToken: string }, role: string, rememberMe = false) {
  const base = getCookieBaseOptions();
  const refreshMaxAge = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;

  res.cookie('accessToken', tokens.accessToken, {
    ...base,
    maxAge: 15 * 60 * 1000
  });

  res.cookie('refreshToken', tokens.refreshToken, {
    ...base,
    maxAge: refreshMaxAge
  });

  res.cookie('userRole', role, {
    ...base,
    maxAge: refreshMaxAge
  });
}

function clearAuthCookies(res: Response) {
  const base = getCookieBaseOptions();
  res.clearCookie('accessToken', base);
  res.clearCookie('refreshToken', base);
  res.clearCookie('userRole', base);
}

function computeProfileCompletion(role: string, user: any, profile?: any, links?: { githubLink: string; linkedinLink: string; portfolioLink: string }): number {
  if (role === 'company') {
    const checks = [
      Boolean(user?.name),
      Boolean(profile?.companyName),
      Boolean(profile?.industry),
      Boolean(profile?.description),
      Boolean(profile?.website),
      Boolean(profile?.location)
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }
  if (role === 'admin') return 100;
  const checks = [
    Boolean(user?.name),
    Boolean(profile?.college),
    Boolean(profile?.degree),
    Boolean(profile?.branch),
    Boolean(profile?.graduationYear),
    Array.isArray(profile?.skills) && profile.skills.length > 0,
    Boolean(profile?.bio),
    Boolean(links?.githubLink),
    Boolean(links?.linkedinLink || links?.portfolioLink)
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

function stripSensitiveUser(user: any, profile?: any, options: { includeEmail?: boolean } = { includeEmail: true }): Record<string, unknown> {
  const links: string[] = Array.isArray(profile?.portfolioLinks) ? profile.portfolioLinks : [];
  const githubLink = links.find((l) => l.includes('github.com')) ?? '';
  const linkedinLink = links.find((l) => l.includes('linkedin.com')) ?? '';
  const portfolioLink = links.find((l) => !l.includes('github.com') && !l.includes('linkedin.com')) ?? '';

  const base: Record<string, unknown> = {
    id: String(user._id),
    name: user.name,
    role: user.role,
    avatar: user.avatar || '',
    bio: user.role === 'company' ? (profile?.description || '') : (profile?.bio || ''),
    college: profile?.college || '',
    degree: profile?.degree || '',
    branch: profile?.branch || '',
    graduationYear: profile?.graduationYear ?? undefined,
    skills: profile?.skills || [],
    github: githubLink,
    linkedin: linkedinLink,
    portfolioUrl: user.role === 'company' ? (profile?.website || '') : portfolioLink,
    location: profile?.location || '',
    companyName: profile?.companyName || '',
    companyId: user.role === 'company' && profile?._id ? String(profile._id) : undefined,
    companySlug: profile?.slug || undefined,
    industry: profile?.industry || '',
    website: profile?.website || '',
    companySize: profile?.size || undefined,
    verificationStatus: profile?.verificationStatus || undefined,
    innovationScore: user.innovationScore ?? 0,
    totalWins: profile?.totalWins ?? 0,
    profileCompletion: computeProfileCompletion(user.role, user, profile, { githubLink, linkedinLink, portfolioLink }),
    isVerified: Boolean(user.isVerified),
    isActive: Boolean(user.isActive),
    createdAt: user.createdAt,
    updatedAt: user.updatedAt
  };

  if (options.includeEmail) {
    base.email = user.email;
  }

  return base;
}

async function sendAuthEmail(to: string, subject: string, text: string): Promise<boolean> {
  try {
    const result = await sendTransactionalEmail({ to, subject, text });
    return result.sent;
  } catch (error) {
    console.error(`[Email] Failed to send "${subject}":`, error instanceof Error ? error.message : String(error));
    return false;
  }
}

export function isEmailVerificationRequired(): boolean {
  if (process.env.REQUIRE_EMAIL_VERIFICATION === 'true') return true;
  if (process.env.REQUIRE_EMAIL_VERIFICATION === 'false') return false;
  return process.env.NODE_ENV === 'production' && isEmailConfigured();
}

export async function register(req: Request, res: Response): Promise<void> {
  const payload = registerSchema.parse(req.body);
  const duplicate = await User.findOne({ email: payload.email }).lean();
  if (duplicate) {
    throw new AppError('Email already in use', 409, 'EMAIL_EXISTS');
  }

  const verifyToken = generateOpaqueToken(32);
  const verificationTokenHash = hashToken(verifyToken);
  const verificationRequired = isEmailVerificationRequired();

  const user = await User.create({
    name: payload.name,
    email: payload.email,
    passwordHash: payload.password,
    role: payload.role,
    isVerified: !verificationRequired,
    isActive: true,
    verificationToken: verificationTokenHash,
    verificationTokenExpires: new Date(Date.now() + VERIFICATION_TTL_MS),
    refreshTokens: []
  });

  let profileObj: any = null;
  try {
    if (payload.role === 'company') {
      const companyName = payload.companyName?.trim() || `${payload.name}'s Organization`;
      const baseSlug = slugify(companyName) || 'company';
      const uniqueSlug = `${baseSlug}-${String(user._id).slice(-6)}`;
      profileObj = await Company.create({
        userId: user._id,
        companyName,
        slug: uniqueSlug,
        industry: payload.industry || undefined,
        description: payload.bio || '',
        website: payload.portfolioUrl || undefined,
        verificationStatus: 'pending',
        totalChallenges: 0,
        totalHires: 0,
        rating: 0,
        socialLinks: {}
      });
    } else {
      const portfolioLinks = [payload.portfolioUrl, payload.github, payload.linkedin].filter(Boolean) as string[];
      profileObj = await InnovatorProfile.create({
        userId: user._id,
        bio: payload.bio || '',
        location: payload.location || '',
        college: payload.college || '',
        degree: payload.degree || '',
        branch: payload.branch || '',
        graduationYear: payload.graduationYear,
        skills: payload.skills ?? [],
        portfolioLinks,
        totalWins: 0
      });
    }
  } catch (err) {
    // Clean up orphaned user if profile creation fails
    await User.findByIdAndDelete(user._id).catch(() => undefined);
    throw err;
  }

  const frontendUrl = (process.env.FRONTEND_URL ?? 'http://localhost:3000').split(',')[0].trim().replace(/\/+$/, '');
  const verifyLink = `${frontendUrl}/verify-email/${verifyToken}`;
  const emailSent = await sendAuthEmail(
    payload.email,
    'Verify your Open Innovation Marketplace email',
    `Welcome to Open Innovation Marketplace!\n\nVerify your email by visiting:\n${verifyLink}\n\nThis link expires in 24 hours.`
  );

  const sessionId = allocateSessionId();
  const tokens = createAuthTokens(String(user._id), user.role, user.email, String(sessionId));
  const refreshTokenHash = await bcrypt.hash(tokens.refreshToken, 10);
  user.refreshTokens = [refreshTokenHash];
  await user.save();

  await createSessionAndRecordLogin({
    sessionId,
    user: { _id: user._id, name: user.name, email: user.email, role: user.role },
    refreshToken: tokens.refreshToken,
    expiresAt: new Date(Date.now() + getRefreshSessionTtlMs(false)),
    req,
    isRegistration: true
  });

  setAuthCookies(res, tokens, user.role);

  res.status(201).json({
    success: true,
    message: emailSent
      ? 'Registration successful. Please check your email to verify your account.'
      : 'Registration successful.',
    data: {
      user: stripSensitiveUser(user.toObject(), profileObj?.toObject ? profileObj.toObject() : profileObj),
      emailVerificationRequired: verificationRequired && !user.isVerified,
      emailServiceConfigured: isEmailConfigured()
    }
  });
}

export async function login(req: Request, res: Response): Promise<void> {
  const payload = loginSchema.parse(req.body);
  const user = await User.findByEmail(payload.email);
  if (!user) {
    await recordFailedLogin({
      email: payload.email,
      user: null,
      reason: 'invalid_credentials',
      req
    });
    throw unauthorized('Invalid email or password');
  }
  const isValid = await user.comparePassword(payload.password);
  if (!isValid) {
    await recordFailedLogin({
      email: payload.email,
      user: { _id: user._id, name: user.name, role: user.role },
      reason: 'invalid_credentials',
      req
    });
    throw unauthorized('Invalid email or password');
  }
  if (!user.isActive) {
    await recordFailedLogin({
      email: payload.email,
      user: { _id: user._id, name: user.name, role: user.role },
      reason: 'account_inactive',
      req
    });
    throw new AppError('Account is inactive. Please contact support.', 403, 'ACCOUNT_INACTIVE');
  }
  if (!user.isVerified && isEmailVerificationRequired()) {
    await recordFailedLogin({
      email: payload.email,
      user: { _id: user._id, name: user.name, role: user.role },
      reason: 'email_not_verified',
      req
    });
    throw new AppError('Email is not verified. Please verify your email before logging in.', 403, 'EMAIL_NOT_VERIFIED');
  }

  const sessionId = allocateSessionId();
  const tokens = createAuthTokens(String(user._id), user.role, user.email, String(sessionId));
  const refreshTokenHash = await bcrypt.hash(tokens.refreshToken, 10);
  const existing = Array.isArray(user.refreshTokens) ? user.refreshTokens : [];
  user.refreshTokens = [...existing.slice(-(MAX_ACTIVE_SESSIONS - 1)), refreshTokenHash];
  await user.save();

  await createSessionAndRecordLogin({
    sessionId,
    user: { _id: user._id, name: user.name, email: user.email, role: user.role },
    refreshToken: tokens.refreshToken,
    expiresAt: new Date(Date.now() + getRefreshSessionTtlMs(payload.rememberMe)),
    req
  });

  let profile = null;
  if (user.role === 'innovator') {
    profile = await InnovatorProfile.findOne({ userId: user._id }).lean();
  } else if (user.role === 'company') {
    profile = await Company.findOne({ userId: user._id }).lean();
  }

  setAuthCookies(res, tokens, user.role, payload.rememberMe);

  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: {
      user: stripSensitiveUser(user.toObject(), profile)
    }
  });
}

export async function logout(req: Request, res: Response): Promise<void> {
  const tokenFromCookie = req.cookies?.refreshToken as string | undefined;
  const parsed = refreshTokenSchema.safeParse(req.body ?? {});
  const presentedToken = tokenFromCookie || (parsed.success ? parsed.data.refreshToken : undefined);

  if (presentedToken) {
    try {
      const decoded = verifyRefreshToken(presentedToken);
      const user = await User.findById(decoded.userId).select('+refreshTokens');
      if (user && Array.isArray(user.refreshTokens)) {
        const keep: string[] = [];
        for (const storedHash of user.refreshTokens) {
          const matches = await bcrypt.compare(presentedToken, storedHash);
          if (!matches) {
            keep.push(storedHash);
          }
        }
        user.refreshTokens = keep;
        await user.save();
      }
      await recordLogout({
        sessionId: decoded.sid ?? null,
        userId: decoded.userId,
        refreshToken: presentedToken,
        req
      });
    } catch {
      // Clear cookies even if the refresh token is already expired or invalid
    }
  }

  clearAuthCookies(res);
  res.status(200).json({ success: true, message: 'Logged out successfully', data: null });
}

export async function refreshToken(req: Request, res: Response): Promise<void> {
  const tokenFromCookie = req.cookies?.refreshToken as string | undefined;
  const parsed = refreshTokenSchema.safeParse(req.body ?? {});
  const presentedToken = tokenFromCookie || (parsed.success ? parsed.data.refreshToken : undefined);

  if (!presentedToken) {
    clearAuthCookies(res);
    throw unauthorized('Refresh token missing');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(presentedToken);
  } catch {
    clearAuthCookies(res);
    throw unauthorized('Invalid or expired refresh token');
  }

  const user = await User.findById(decoded.userId).select('+refreshTokens');
  if (!user || !user.isActive) {
    clearAuthCookies(res);
    throw unauthorized('Invalid refresh token');
  }

  const storedTokens = Array.isArray(user.refreshTokens) ? user.refreshTokens : [];
  let matchedIndex = -1;
  for (let i = 0; i < storedTokens.length; i += 1) {
    if (await bcrypt.compare(presentedToken, storedTokens[i])) {
      matchedIndex = i;
      break;
    }
  }

  if (matchedIndex === -1) {
    // Possible token reuse detected — revoke all sessions for safety
    user.refreshTokens = [];
    await user.save();
    await revokeAllUserSessions({ userId: user._id, reason: 'refresh_token_reuse_detected' });
    clearAuthCookies(res);
    throw unauthorized('Refresh token revoked');
  }

  const tokens = createAuthTokens(String(user._id), user.role, user.email, decoded.sid);
  const rotation = await rotateSessionOnRefresh({
    sessionId: decoded.sid,
    userId: String(user._id),
    newRefreshToken: tokens.refreshToken,
    expiresAt: new Date(Date.now() + getRefreshSessionTtlMs(false))
  });
  if (!rotation.allowed) {
    const remainingWithoutToken = storedTokens.filter((_, idx) => idx !== matchedIndex);
    user.refreshTokens = remainingWithoutToken;
    await user.save();
    clearAuthCookies(res);
    throw unauthorized('Session has been revoked or expired');
  }

  const newHash = await bcrypt.hash(tokens.refreshToken, 10);
  const remaining = storedTokens.filter((_, idx) => idx !== matchedIndex);
  user.refreshTokens = [...remaining.slice(-(MAX_ACTIVE_SESSIONS - 1)), newHash];
  await user.save();

  setAuthCookies(res, tokens, user.role);

  res.status(200).json({
    success: true,
    message: 'Token refreshed',
    data: { refreshed: true }
  });
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  const payload = forgotPasswordSchema.parse(req.body);
  const genericMessage = 'If an account with that email exists, a password reset link has been sent.';

  const user = await User.findOne({ email: payload.email }).select('+passwordResetToken +passwordResetExpires');
  if (!user || !user.isActive) {
    res.status(200).json({ success: true, message: genericMessage, data: null });
    return;
  }

  const rawResetToken = generateOpaqueToken(32);
  user.passwordResetToken = hashToken(rawResetToken);
  user.passwordResetExpires = new Date(Date.now() + RESET_TTL_MS);
  await user.save();

  const frontendUrl = (process.env.FRONTEND_URL ?? 'http://localhost:3000').split(',')[0].trim().replace(/\/+$/, '');
  const resetLink = `${frontendUrl}/reset-password?token=${rawResetToken}`;
  const emailSent = await sendAuthEmail(
    user.email,
    'Reset your Open Innovation Marketplace password',
    `You requested a password reset.\n\nClick the link below to set a new password (expires in 1 hour):\n${resetLink}\n\nIf you did not request this, you can safely ignore this email.`
  );

  if (!emailSent && process.env.NODE_ENV !== 'production') {
    console.warn('[Auth] SMTP not configured; password reset email was not sent.');
  }

  res.status(200).json({
    success: true,
    message: genericMessage,
    data: emailSent ? null : { emailServiceConfigured: false }
  });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  const payload = resetPasswordSchema.parse(req.body);
  const tokenHash = hashToken(payload.token);

  const user = await User.findOne({
    passwordResetToken: tokenHash,
    passwordResetExpires: { $gt: new Date() }
  }).select('+passwordResetToken +passwordResetExpires +refreshTokens');

  if (!user) {
    throw validationError('Invalid or expired password reset token');
  }

  user.passwordHash = payload.password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.refreshTokens = []; // Revoke all active sessions on password reset
  await user.save();
  await revokeAllUserSessions({ userId: user._id, reason: 'password_reset' });

  clearAuthCookies(res);
  res.status(200).json({ success: true, message: 'Password reset successful. Please sign in with your new password.', data: null });
}

export async function changePassword(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw unauthorized('Authentication required');
  }
  const payload = changePasswordSchema.parse(req.body);
  const user = await User.findById(req.user.userId).select('+passwordHash +refreshTokens');
  if (!user) {
    throw unauthorized('User not found');
  }

  const isCurrentValid = await user.comparePassword(payload.currentPassword);
  if (!isCurrentValid) {
    throw unauthorized('Current password is incorrect');
  }

  user.passwordHash = payload.newPassword;
  user.refreshTokens = [];
  await user.save();
  await revokeAllUserSessions({ userId: user._id, reason: 'password_changed' });

  const sessionId = allocateSessionId();
  const tokens = createAuthTokens(String(user._id), user.role, user.email, String(sessionId));
  const refreshHash = await bcrypt.hash(tokens.refreshToken, 10);
  user.refreshTokens = [refreshHash];
  await user.save();
  await createSessionAndRecordLogin({
    sessionId,
    user: { _id: user._id, name: user.name, email: user.email, role: user.role },
    refreshToken: tokens.refreshToken,
    expiresAt: new Date(Date.now() + getRefreshSessionTtlMs(false)),
    req,
    isRegistration: true
  });
  setAuthCookies(res, tokens, user.role);

  res.status(200).json({ success: true, message: 'Password updated successfully', data: null });
}

export async function resendVerification(req: Request, res: Response): Promise<void> {
  const payload = forgotPasswordSchema.parse(req.body);
  const genericMessage = 'If an unverified account with that email exists, a new verification link has been sent.';

  const user = await User.findOne({ email: payload.email }).select('+verificationToken +verificationTokenExpires');
  if (!user || !user.isActive || user.isVerified) {
    res.status(200).json({ success: true, message: genericMessage, data: null });
    return;
  }

  const verifyToken = generateOpaqueToken(32);
  user.verificationToken = hashToken(verifyToken);
  user.verificationTokenExpires = new Date(Date.now() + VERIFICATION_TTL_MS);
  await user.save();

  const frontendUrl = (process.env.FRONTEND_URL ?? 'http://localhost:3000').split(',')[0].trim().replace(/\/+$/, '');
  const verifyLink = `${frontendUrl}/verify-email/${verifyToken}`;
  const emailSent = await sendAuthEmail(
    user.email,
    'Verify your Open Innovation Marketplace email',
    `Verify your email by visiting:\n${verifyLink}\n\nThis link expires in 24 hours.`
  );

  res.status(200).json({
    success: true,
    message: genericMessage,
    data: emailSent ? null : { emailServiceConfigured: false }
  });
}

export async function verifyEmail(req: Request, res: Response): Promise<void> {
  const params = verifyEmailSchema.parse({ token: req.params.token });
  const tokenHash = hashToken(params.token);

  const user = await User.findOne({
    verificationToken: tokenHash,
    $or: [
      { verificationTokenExpires: { $gt: new Date() } },
      { verificationTokenExpires: { $exists: false } }
    ]
  }).select('+verificationToken +verificationTokenExpires');

  if (!user) {
    throw validationError('Invalid or expired verification token');
  }

  user.isVerified = true;
  user.verificationToken = undefined;
  user.verificationTokenExpires = undefined;
  await user.save();

  res.status(200).json({ success: true, message: 'Email verified successfully', data: null });
}

export async function getMe(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw unauthorized('Authentication required');
  }
  const user = await User.findById(req.user.userId).lean();
  if (!user || !user.isActive) {
    throw unauthorized('User not found');
  }
  let profile = null;
  if (user.role === 'innovator') {
    profile = await InnovatorProfile.findOne({ userId: user._id }).lean();
  } else if (user.role === 'company') {
    profile = await Company.findOne({ userId: user._id }).lean();
  }
  res.status(200).json({ success: true, message: 'Profile loaded', data: stripSensitiveUser(user, profile) });
}

export async function getUserProfileById(req: Request, res: Response): Promise<void> {
  const idOrUsername = String(req.params.id ?? '').trim().slice(0, 100);
  if (!idOrUsername) {
    throw validationError('Invalid user identifier');
  }

  let user: any = null;
  if (mongoose.Types.ObjectId.isValid(idOrUsername)) {
    user = await User.findById(idOrUsername).lean();
  }
  if (!user) {
    const targetName = idOrUsername.replace(/-/g, ' ');
    user = await User.findOne({ name: new RegExp(`^${escapeRegex(targetName)}$`, 'i') }).lean();
  }
  if (!user) {
    const githubHandle = idOrUsername.replace(/^@/, '');
    const innovatorProfile = await InnovatorProfile.findOne({
      portfolioLinks: { $elemMatch: { $regex: escapeRegex(githubHandle), $options: 'i' } }
    }).lean();
    if (innovatorProfile) {
      user = await User.findById(innovatorProfile.userId).lean();
    }
  }
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  let profile = null;
  if (user.role === 'innovator') {
    profile = await InnovatorProfile.findOne({ userId: user._id }).lean();
  } else if (user.role === 'company') {
    profile = await Company.findOne({ userId: user._id }).lean();
  }

  const [wins, totalSubmissions] = await Promise.all([
    Submission.find({ userId: user._id, status: 'winner' })
      .populate('challengeId', 'title slug category difficulty prizes deadline status')
      .sort({ createdAt: -1 })
      .lean(),
    Submission.countDocuments({ userId: user._id })
  ]);

  res.status(200).json({
    success: true,
    message: 'User profile loaded',
    data: {
      user: stripSensitiveUser(user, profile, { includeEmail: false }),
      totalSubmissions,
      wins: wins.map((s: any) => ({
        id: String(s._id),
        title: s.title,
        challenge: s.challengeId,
        score: s.score,
        createdAt: s.createdAt
      }))
    }
  });
}

export async function updateProfile(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw unauthorized('Authentication required');
  }

  const payload = updateProfileSchema.parse(req.body);
  const user = await User.findById(req.user.userId);
  if (!user) {
    throw unauthorized('User not found');
  }

  if (payload.name !== undefined) {
    user.name = payload.name;
  }

  const finalAvatar = payload.avatar !== undefined ? payload.avatar : payload.avatarUrl;
  if (finalAvatar !== undefined) {
    user.avatar = finalAvatar;
  }

  await user.save();

  let profileObj: any = null;
  if (user.role === 'innovator') {
    profileObj = await InnovatorProfile.findOne({ userId: user._id });
    const links: string[] = Array.isArray(profileObj?.portfolioLinks) ? [...profileObj.portfolioLinks] : [];

    const replaceLink = (predicate: (l: string) => boolean, next?: string) => {
      if (next === undefined) return;
      const filtered = links.filter((l) => !predicate(l));
      links.length = 0;
      links.push(...filtered);
      if (next) links.push(next);
    };

    replaceLink((l) => !l.includes('github.com') && !l.includes('linkedin.com'), payload.portfolioUrl);
    replaceLink((l) => l.includes('github.com'), payload.github ?? payload.githubUrl);
    replaceLink((l) => l.includes('linkedin.com'), payload.linkedin);

    if (!profileObj) {
      profileObj = await InnovatorProfile.create({
        userId: user._id,
        bio: payload.bio ?? '',
        location: payload.location ?? '',
        college: payload.college ?? '',
        degree: payload.degree ?? '',
        branch: payload.branch ?? '',
        graduationYear: payload.graduationYear,
        skills: payload.skills ?? [],
        portfolioLinks: links,
        totalWins: 0
      });
    } else {
      if (payload.bio !== undefined) profileObj.bio = payload.bio;
      if (payload.location !== undefined) profileObj.location = payload.location;
      if (payload.college !== undefined) profileObj.college = payload.college;
      if (payload.degree !== undefined) profileObj.degree = payload.degree;
      if (payload.branch !== undefined) profileObj.branch = payload.branch;
      if (payload.graduationYear !== undefined) profileObj.graduationYear = payload.graduationYear;
      if (payload.skills !== undefined) profileObj.skills = payload.skills;
      if (
        payload.portfolioUrl !== undefined ||
        payload.github !== undefined ||
        payload.githubUrl !== undefined ||
        payload.linkedin !== undefined
      ) {
        profileObj.portfolioLinks = links;
      }
      await profileObj.save();
    }
  } else if (user.role === 'company') {
    profileObj = await Company.findOne({ userId: user._id });
    if (!profileObj) {
      profileObj = await Company.create({
        userId: user._id,
        companyName: payload.companyName ?? `${user.name}'s Organization`,
        slug: `${slugify(payload.companyName ?? user.name)}-${String(user._id).slice(-6)}`,
        verificationStatus: 'pending',
        totalChallenges: 0,
        totalHires: 0,
        rating: 0,
        socialLinks: {}
      });
    }
    if (payload.companyName !== undefined) profileObj.companyName = payload.companyName;
    if (payload.bio !== undefined) profileObj.description = payload.bio;
    if (payload.location !== undefined) profileObj.location = payload.location;
    if (payload.industry !== undefined) profileObj.industry = payload.industry;
    if (payload.size !== undefined) profileObj.size = payload.size;
    if (payload.website !== undefined) profileObj.website = payload.website;
    else if (payload.portfolioUrl !== undefined) profileObj.website = payload.portfolioUrl;
    await profileObj.save();
  }

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: stripSensitiveUser(user.toObject(), profileObj?.toObject ? profileObj.toObject() : profileObj)
  });
}

export async function getSocketToken(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw unauthorized('Authentication required');
  }
  const token = generateAccessToken({
    userId: req.user.userId,
    role: req.user.role,
    email: req.user.email,
    ...(req.user.sid ? { sid: req.user.sid } : {}),
    type: 'access'
  });
  res.status(200).json({ success: true, message: 'Socket token issued', data: { token } });
}
