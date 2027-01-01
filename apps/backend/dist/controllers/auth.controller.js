"use strict";
/*
 * Purpose: Authentication controller for account lifecycle, cookie-based JWT auth,
 * token rotation, email verification, and password reset.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.isEmailVerificationRequired = isEmailVerificationRequired;
exports.register = register;
exports.login = login;
exports.logout = logout;
exports.refreshToken = refreshToken;
exports.forgotPassword = forgotPassword;
exports.resetPassword = resetPassword;
exports.changePassword = changePassword;
exports.resendVerification = resendVerification;
exports.verifyEmail = verifyEmail;
exports.getMe = getMe;
exports.getUserProfileById = getUserProfileById;
exports.updateProfile = updateProfile;
exports.getSocketToken = getSocketToken;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const mongoose_1 = __importDefault(require("mongoose"));
const User_model_1 = require("../models/User.model");
const Company_model_1 = require("../models/Company.model");
const Submission_model_1 = require("../models/Submission.model");
const InnovatorProfile_model_1 = require("../models/InnovatorProfile.model");
const email_1 = require("../config/email");
const errorHandler_middleware_1 = require("../middleware/errorHandler.middleware");
const jwt_utils_1 = require("../utils/jwt.utils");
const security_utils_1 = require("../utils/security.utils");
const auth_validator_1 = require("../validators/auth.validator");
const MAX_ACTIVE_SESSIONS = 5;
const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour
function slugify(input) {
    return input
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 60);
}
function getCookieBaseOptions() {
    const isProduction = process.env.NODE_ENV === 'production';
    const sameSite = process.env.COOKIE_SAME_SITE || (isProduction ? 'none' : 'lax');
    return {
        httpOnly: true,
        secure: isProduction || sameSite === 'none',
        sameSite,
        path: '/'
    };
}
function createAuthTokens(userId, role, email) {
    const payload = { userId, role, email };
    return {
        accessToken: (0, jwt_utils_1.generateAccessToken)({ ...payload, type: 'access' }),
        refreshToken: (0, jwt_utils_1.generateRefreshToken)({ ...payload, type: 'refresh' })
    };
}
function setAuthCookies(res, tokens, role, rememberMe = false) {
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
function clearAuthCookies(res) {
    const base = getCookieBaseOptions();
    res.clearCookie('accessToken', base);
    res.clearCookie('refreshToken', base);
    res.clearCookie('userRole', base);
}
function computeProfileCompletion(role, user, profile, links) {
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
    if (role === 'admin')
        return 100;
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
function stripSensitiveUser(user, profile, options = { includeEmail: true }) {
    const links = Array.isArray(profile?.portfolioLinks) ? profile.portfolioLinks : [];
    const githubLink = links.find((l) => l.includes('github.com')) ?? '';
    const linkedinLink = links.find((l) => l.includes('linkedin.com')) ?? '';
    const portfolioLink = links.find((l) => !l.includes('github.com') && !l.includes('linkedin.com')) ?? '';
    const base = {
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
async function sendAuthEmail(to, subject, text) {
    try {
        const result = await (0, email_1.sendTransactionalEmail)({ to, subject, text });
        return result.sent;
    }
    catch (error) {
        console.error(`[Email] Failed to send "${subject}":`, error instanceof Error ? error.message : String(error));
        return false;
    }
}
function isEmailVerificationRequired() {
    if (process.env.REQUIRE_EMAIL_VERIFICATION === 'true')
        return true;
    if (process.env.REQUIRE_EMAIL_VERIFICATION === 'false')
        return false;
    return process.env.NODE_ENV === 'production' && (0, email_1.isEmailConfigured)();
}
async function register(req, res) {
    const payload = auth_validator_1.registerSchema.parse(req.body);
    const duplicate = await User_model_1.User.findOne({ email: payload.email }).lean();
    if (duplicate) {
        throw new errorHandler_middleware_1.AppError('Email already in use', 409, 'EMAIL_EXISTS');
    }
    const verifyToken = (0, jwt_utils_1.generateOpaqueToken)(32);
    const verificationTokenHash = (0, jwt_utils_1.hashToken)(verifyToken);
    const verificationRequired = isEmailVerificationRequired();
    const user = await User_model_1.User.create({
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
    let profileObj = null;
    try {
        if (payload.role === 'company') {
            const companyName = payload.companyName?.trim() || `${payload.name}'s Organization`;
            const baseSlug = slugify(companyName) || 'company';
            const uniqueSlug = `${baseSlug}-${String(user._id).slice(-6)}`;
            profileObj = await Company_model_1.Company.create({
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
        }
        else {
            const portfolioLinks = [payload.portfolioUrl, payload.github, payload.linkedin].filter(Boolean);
            profileObj = await InnovatorProfile_model_1.InnovatorProfile.create({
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
    }
    catch (err) {
        // Clean up orphaned user if profile creation fails
        await User_model_1.User.findByIdAndDelete(user._id).catch(() => undefined);
        throw err;
    }
    const frontendUrl = (process.env.FRONTEND_URL ?? 'http://localhost:3000').split(',')[0].trim().replace(/\/+$/, '');
    const verifyLink = `${frontendUrl}/verify-email/${verifyToken}`;
    const emailSent = await sendAuthEmail(payload.email, 'Verify your Open Innovation Marketplace email', `Welcome to Open Innovation Marketplace!\n\nVerify your email by visiting:\n${verifyLink}\n\nThis link expires in 24 hours.`);
    const tokens = createAuthTokens(String(user._id), user.role, user.email);
    const refreshTokenHash = await bcryptjs_1.default.hash(tokens.refreshToken, 10);
    user.refreshTokens = [refreshTokenHash];
    await user.save();
    setAuthCookies(res, tokens, user.role);
    res.status(201).json({
        success: true,
        message: emailSent
            ? 'Registration successful. Please check your email to verify your account.'
            : 'Registration successful.',
        data: {
            user: stripSensitiveUser(user.toObject(), profileObj?.toObject ? profileObj.toObject() : profileObj),
            emailVerificationRequired: verificationRequired && !user.isVerified,
            emailServiceConfigured: (0, email_1.isEmailConfigured)()
        }
    });
}
async function login(req, res) {
    const payload = auth_validator_1.loginSchema.parse(req.body);
    const user = await User_model_1.User.findByEmail(payload.email);
    if (!user) {
        throw (0, errorHandler_middleware_1.unauthorized)('Invalid email or password');
    }
    const isValid = await user.comparePassword(payload.password);
    if (!isValid) {
        throw (0, errorHandler_middleware_1.unauthorized)('Invalid email or password');
    }
    if (!user.isActive) {
        throw new errorHandler_middleware_1.AppError('Account is inactive. Please contact support.', 403, 'ACCOUNT_INACTIVE');
    }
    if (!user.isVerified && isEmailVerificationRequired()) {
        throw new errorHandler_middleware_1.AppError('Email is not verified. Please verify your email before logging in.', 403, 'EMAIL_NOT_VERIFIED');
    }
    const tokens = createAuthTokens(String(user._id), user.role, user.email);
    const refreshTokenHash = await bcryptjs_1.default.hash(tokens.refreshToken, 10);
    const existing = Array.isArray(user.refreshTokens) ? user.refreshTokens : [];
    user.refreshTokens = [...existing.slice(-(MAX_ACTIVE_SESSIONS - 1)), refreshTokenHash];
    await user.save();
    let profile = null;
    if (user.role === 'innovator') {
        profile = await InnovatorProfile_model_1.InnovatorProfile.findOne({ userId: user._id }).lean();
    }
    else if (user.role === 'company') {
        profile = await Company_model_1.Company.findOne({ userId: user._id }).lean();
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
async function logout(req, res) {
    const tokenFromCookie = req.cookies?.refreshToken;
    const parsed = auth_validator_1.refreshTokenSchema.safeParse(req.body ?? {});
    const presentedToken = tokenFromCookie || (parsed.success ? parsed.data.refreshToken : undefined);
    if (presentedToken) {
        try {
            const decoded = (0, jwt_utils_1.verifyRefreshToken)(presentedToken);
            const user = await User_model_1.User.findById(decoded.userId).select('+refreshTokens');
            if (user && Array.isArray(user.refreshTokens)) {
                const keep = [];
                for (const storedHash of user.refreshTokens) {
                    const matches = await bcryptjs_1.default.compare(presentedToken, storedHash);
                    if (!matches) {
                        keep.push(storedHash);
                    }
                }
                user.refreshTokens = keep;
                await user.save();
            }
        }
        catch {
            // Clear cookies even if the refresh token is already expired or invalid
        }
    }
    clearAuthCookies(res);
    res.status(200).json({ success: true, message: 'Logged out successfully', data: null });
}
async function refreshToken(req, res) {
    const tokenFromCookie = req.cookies?.refreshToken;
    const parsed = auth_validator_1.refreshTokenSchema.safeParse(req.body ?? {});
    const presentedToken = tokenFromCookie || (parsed.success ? parsed.data.refreshToken : undefined);
    if (!presentedToken) {
        clearAuthCookies(res);
        throw (0, errorHandler_middleware_1.unauthorized)('Refresh token missing');
    }
    let decoded;
    try {
        decoded = (0, jwt_utils_1.verifyRefreshToken)(presentedToken);
    }
    catch {
        clearAuthCookies(res);
        throw (0, errorHandler_middleware_1.unauthorized)('Invalid or expired refresh token');
    }
    const user = await User_model_1.User.findById(decoded.userId).select('+refreshTokens');
    if (!user || !user.isActive) {
        clearAuthCookies(res);
        throw (0, errorHandler_middleware_1.unauthorized)('Invalid refresh token');
    }
    const storedTokens = Array.isArray(user.refreshTokens) ? user.refreshTokens : [];
    let matchedIndex = -1;
    for (let i = 0; i < storedTokens.length; i += 1) {
        if (await bcryptjs_1.default.compare(presentedToken, storedTokens[i])) {
            matchedIndex = i;
            break;
        }
    }
    if (matchedIndex === -1) {
        // Possible token reuse detected — revoke all sessions for safety
        user.refreshTokens = [];
        await user.save();
        clearAuthCookies(res);
        throw (0, errorHandler_middleware_1.unauthorized)('Refresh token revoked');
    }
    const tokens = createAuthTokens(String(user._id), user.role, user.email);
    const newHash = await bcryptjs_1.default.hash(tokens.refreshToken, 10);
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
async function forgotPassword(req, res) {
    const payload = auth_validator_1.forgotPasswordSchema.parse(req.body);
    const genericMessage = 'If an account with that email exists, a password reset link has been sent.';
    const user = await User_model_1.User.findOne({ email: payload.email }).select('+passwordResetToken +passwordResetExpires');
    if (!user || !user.isActive) {
        res.status(200).json({ success: true, message: genericMessage, data: null });
        return;
    }
    const rawResetToken = (0, jwt_utils_1.generateOpaqueToken)(32);
    user.passwordResetToken = (0, jwt_utils_1.hashToken)(rawResetToken);
    user.passwordResetExpires = new Date(Date.now() + RESET_TTL_MS);
    await user.save();
    const frontendUrl = (process.env.FRONTEND_URL ?? 'http://localhost:3000').split(',')[0].trim().replace(/\/+$/, '');
    const resetLink = `${frontendUrl}/reset-password?token=${rawResetToken}`;
    const emailSent = await sendAuthEmail(user.email, 'Reset your Open Innovation Marketplace password', `You requested a password reset.\n\nClick the link below to set a new password (expires in 1 hour):\n${resetLink}\n\nIf you did not request this, you can safely ignore this email.`);
    if (!emailSent && process.env.NODE_ENV !== 'production') {
        console.warn('[Auth] SMTP not configured; password reset email was not sent.');
    }
    res.status(200).json({
        success: true,
        message: genericMessage,
        data: emailSent ? null : { emailServiceConfigured: false }
    });
}
async function resetPassword(req, res) {
    const payload = auth_validator_1.resetPasswordSchema.parse(req.body);
    const tokenHash = (0, jwt_utils_1.hashToken)(payload.token);
    const user = await User_model_1.User.findOne({
        passwordResetToken: tokenHash,
        passwordResetExpires: { $gt: new Date() }
    }).select('+passwordResetToken +passwordResetExpires +refreshTokens');
    if (!user) {
        throw (0, errorHandler_middleware_1.validationError)('Invalid or expired password reset token');
    }
    user.passwordHash = payload.password;
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    user.refreshTokens = []; // Revoke all active sessions on password reset
    await user.save();
    clearAuthCookies(res);
    res.status(200).json({ success: true, message: 'Password reset successful. Please sign in with your new password.', data: null });
}
async function changePassword(req, res) {
    if (!req.user) {
        throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
    }
    const payload = auth_validator_1.changePasswordSchema.parse(req.body);
    const user = await User_model_1.User.findById(req.user.userId).select('+passwordHash +refreshTokens');
    if (!user) {
        throw (0, errorHandler_middleware_1.unauthorized)('User not found');
    }
    const isCurrentValid = await user.comparePassword(payload.currentPassword);
    if (!isCurrentValid) {
        throw (0, errorHandler_middleware_1.unauthorized)('Current password is incorrect');
    }
    user.passwordHash = payload.newPassword;
    user.refreshTokens = [];
    await user.save();
    const tokens = createAuthTokens(String(user._id), user.role, user.email);
    const refreshHash = await bcryptjs_1.default.hash(tokens.refreshToken, 10);
    user.refreshTokens = [refreshHash];
    await user.save();
    setAuthCookies(res, tokens, user.role);
    res.status(200).json({ success: true, message: 'Password updated successfully', data: null });
}
async function resendVerification(req, res) {
    const payload = auth_validator_1.forgotPasswordSchema.parse(req.body);
    const genericMessage = 'If an unverified account with that email exists, a new verification link has been sent.';
    const user = await User_model_1.User.findOne({ email: payload.email }).select('+verificationToken +verificationTokenExpires');
    if (!user || !user.isActive || user.isVerified) {
        res.status(200).json({ success: true, message: genericMessage, data: null });
        return;
    }
    const verifyToken = (0, jwt_utils_1.generateOpaqueToken)(32);
    user.verificationToken = (0, jwt_utils_1.hashToken)(verifyToken);
    user.verificationTokenExpires = new Date(Date.now() + VERIFICATION_TTL_MS);
    await user.save();
    const frontendUrl = (process.env.FRONTEND_URL ?? 'http://localhost:3000').split(',')[0].trim().replace(/\/+$/, '');
    const verifyLink = `${frontendUrl}/verify-email/${verifyToken}`;
    const emailSent = await sendAuthEmail(user.email, 'Verify your Open Innovation Marketplace email', `Verify your email by visiting:\n${verifyLink}\n\nThis link expires in 24 hours.`);
    res.status(200).json({
        success: true,
        message: genericMessage,
        data: emailSent ? null : { emailServiceConfigured: false }
    });
}
async function verifyEmail(req, res) {
    const params = auth_validator_1.verifyEmailSchema.parse({ token: req.params.token });
    const tokenHash = (0, jwt_utils_1.hashToken)(params.token);
    const user = await User_model_1.User.findOne({
        verificationToken: tokenHash,
        $or: [
            { verificationTokenExpires: { $gt: new Date() } },
            { verificationTokenExpires: { $exists: false } }
        ]
    }).select('+verificationToken +verificationTokenExpires');
    if (!user) {
        throw (0, errorHandler_middleware_1.validationError)('Invalid or expired verification token');
    }
    user.isVerified = true;
    user.verificationToken = undefined;
    user.verificationTokenExpires = undefined;
    await user.save();
    res.status(200).json({ success: true, message: 'Email verified successfully', data: null });
}
async function getMe(req, res) {
    if (!req.user) {
        throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
    }
    const user = await User_model_1.User.findById(req.user.userId).lean();
    if (!user || !user.isActive) {
        throw (0, errorHandler_middleware_1.unauthorized)('User not found');
    }
    let profile = null;
    if (user.role === 'innovator') {
        profile = await InnovatorProfile_model_1.InnovatorProfile.findOne({ userId: user._id }).lean();
    }
    else if (user.role === 'company') {
        profile = await Company_model_1.Company.findOne({ userId: user._id }).lean();
    }
    res.status(200).json({ success: true, message: 'Profile loaded', data: stripSensitiveUser(user, profile) });
}
async function getUserProfileById(req, res) {
    const idOrUsername = String(req.params.id ?? '').trim().slice(0, 100);
    if (!idOrUsername) {
        throw (0, errorHandler_middleware_1.validationError)('Invalid user identifier');
    }
    let user = null;
    if (mongoose_1.default.Types.ObjectId.isValid(idOrUsername)) {
        user = await User_model_1.User.findById(idOrUsername).lean();
    }
    if (!user) {
        const targetName = idOrUsername.replace(/-/g, ' ');
        user = await User_model_1.User.findOne({ name: new RegExp(`^${(0, security_utils_1.escapeRegex)(targetName)}$`, 'i') }).lean();
    }
    if (!user) {
        const githubHandle = idOrUsername.replace(/^@/, '');
        const innovatorProfile = await InnovatorProfile_model_1.InnovatorProfile.findOne({
            portfolioLinks: { $elemMatch: { $regex: (0, security_utils_1.escapeRegex)(githubHandle), $options: 'i' } }
        }).lean();
        if (innovatorProfile) {
            user = await User_model_1.User.findById(innovatorProfile.userId).lean();
        }
    }
    if (!user) {
        throw new errorHandler_middleware_1.AppError('User not found', 404, 'USER_NOT_FOUND');
    }
    let profile = null;
    if (user.role === 'innovator') {
        profile = await InnovatorProfile_model_1.InnovatorProfile.findOne({ userId: user._id }).lean();
    }
    else if (user.role === 'company') {
        profile = await Company_model_1.Company.findOne({ userId: user._id }).lean();
    }
    const [wins, totalSubmissions] = await Promise.all([
        Submission_model_1.Submission.find({ userId: user._id, status: 'winner' })
            .populate('challengeId', 'title slug category difficulty prizes deadline status')
            .sort({ createdAt: -1 })
            .lean(),
        Submission_model_1.Submission.countDocuments({ userId: user._id })
    ]);
    res.status(200).json({
        success: true,
        message: 'User profile loaded',
        data: {
            user: stripSensitiveUser(user, profile, { includeEmail: false }),
            totalSubmissions,
            wins: wins.map((s) => ({
                id: String(s._id),
                title: s.title,
                challenge: s.challengeId,
                score: s.score,
                createdAt: s.createdAt
            }))
        }
    });
}
async function updateProfile(req, res) {
    if (!req.user) {
        throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
    }
    const payload = auth_validator_1.updateProfileSchema.parse(req.body);
    const user = await User_model_1.User.findById(req.user.userId);
    if (!user) {
        throw (0, errorHandler_middleware_1.unauthorized)('User not found');
    }
    if (payload.name !== undefined) {
        user.name = payload.name;
    }
    const finalAvatar = payload.avatar !== undefined ? payload.avatar : payload.avatarUrl;
    if (finalAvatar !== undefined) {
        user.avatar = finalAvatar;
    }
    await user.save();
    let profileObj = null;
    if (user.role === 'innovator') {
        profileObj = await InnovatorProfile_model_1.InnovatorProfile.findOne({ userId: user._id });
        const links = Array.isArray(profileObj?.portfolioLinks) ? [...profileObj.portfolioLinks] : [];
        const replaceLink = (predicate, next) => {
            if (next === undefined)
                return;
            const filtered = links.filter((l) => !predicate(l));
            links.length = 0;
            links.push(...filtered);
            if (next)
                links.push(next);
        };
        replaceLink((l) => !l.includes('github.com') && !l.includes('linkedin.com'), payload.portfolioUrl);
        replaceLink((l) => l.includes('github.com'), payload.github ?? payload.githubUrl);
        replaceLink((l) => l.includes('linkedin.com'), payload.linkedin);
        if (!profileObj) {
            profileObj = await InnovatorProfile_model_1.InnovatorProfile.create({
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
        }
        else {
            if (payload.bio !== undefined)
                profileObj.bio = payload.bio;
            if (payload.location !== undefined)
                profileObj.location = payload.location;
            if (payload.college !== undefined)
                profileObj.college = payload.college;
            if (payload.degree !== undefined)
                profileObj.degree = payload.degree;
            if (payload.branch !== undefined)
                profileObj.branch = payload.branch;
            if (payload.graduationYear !== undefined)
                profileObj.graduationYear = payload.graduationYear;
            if (payload.skills !== undefined)
                profileObj.skills = payload.skills;
            if (payload.portfolioUrl !== undefined ||
                payload.github !== undefined ||
                payload.githubUrl !== undefined ||
                payload.linkedin !== undefined) {
                profileObj.portfolioLinks = links;
            }
            await profileObj.save();
        }
    }
    else if (user.role === 'company') {
        profileObj = await Company_model_1.Company.findOne({ userId: user._id });
        if (!profileObj) {
            profileObj = await Company_model_1.Company.create({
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
        if (payload.companyName !== undefined)
            profileObj.companyName = payload.companyName;
        if (payload.bio !== undefined)
            profileObj.description = payload.bio;
        if (payload.location !== undefined)
            profileObj.location = payload.location;
        if (payload.industry !== undefined)
            profileObj.industry = payload.industry;
        if (payload.size !== undefined)
            profileObj.size = payload.size;
        if (payload.website !== undefined)
            profileObj.website = payload.website;
        else if (payload.portfolioUrl !== undefined)
            profileObj.website = payload.portfolioUrl;
        await profileObj.save();
    }
    res.status(200).json({
        success: true,
        message: 'Profile updated successfully',
        data: stripSensitiveUser(user.toObject(), profileObj?.toObject ? profileObj.toObject() : profileObj)
    });
}
async function getSocketToken(req, res) {
    if (!req.user) {
        throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
    }
    const token = (0, jwt_utils_1.generateAccessToken)({
        userId: req.user.userId,
        role: req.user.role,
        email: req.user.email,
        type: 'access'
    });
    res.status(200).json({ success: true, message: 'Socket token issued', data: { token } });
}
