"use strict";
/*
 * Purpose: Authentication controller for account lifecycle and token rotation.
 * Author: Copilot
 * Date: 2026-06-28
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.register = register;
exports.login = login;
exports.logout = logout;
exports.refreshToken = refreshToken;
exports.forgotPassword = forgotPassword;
exports.resetPassword = resetPassword;
exports.verifyEmail = verifyEmail;
exports.getMe = getMe;
exports.getUserProfileById = getUserProfileById;
exports.updateProfile = updateProfile;
const crypto_1 = __importDefault(require("crypto"));
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const mongoose_1 = __importDefault(require("mongoose"));
const User_model_1 = require("../models/User.model");
const Company_model_1 = require("../models/Company.model");
const Submission_model_1 = require("../models/Submission.model");
const InnovatorProfile_model_1 = require("../models/InnovatorProfile.model");
const email_1 = require("../config/email");
const errorHandler_middleware_1 = require("../middleware/errorHandler.middleware");
const jwt_utils_1 = require("../utils/jwt.utils");
const auth_validator_1 = require("../validators/auth.validator");
function createAuthTokens(userId, role, email) {
    const payload = { userId, role, email, type: 'access' };
    return {
        accessToken: (0, jwt_utils_1.generateAccessToken)(payload),
        refreshToken: (0, jwt_utils_1.generateRefreshToken)({ ...payload, type: 'refresh' })
    };
}
function setAuthCookies(res, tokens, role) {
    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie('accessToken', tokens.accessToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
        maxAge: 15 * 60 * 1000 // 15 minutes
    });
    res.cookie('refreshToken', tokens.refreshToken, {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
    });
    res.cookie('userRole', role, {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000
    });
}
function clearAuthCookies(res) {
    const isProduction = process.env.NODE_ENV === 'production';
    res.clearCookie('accessToken', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
    res.clearCookie('refreshToken', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
    res.clearCookie('userRole', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
}
function stripSensitiveUser(user, profile) {
    return {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        bio: profile?.bio || '',
        skills: profile?.skills || [],
        github: profile?.portfolioLinks?.[0] || '',
        linkedin: '',
        portfolioUrl: profile?.portfolioLinks?.[0] || '',
        innovationScore: user.innovationScore,
        isVerified: user.isVerified,
        isActive: user.isActive,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
    };
}
async function sendMail(to, subject, text) {
    try {
        await email_1.emailTransport.sendMail({
            from: process.env.SMTP_USER ?? 'no-reply@openinnovationmarketplace.com',
            to,
            subject,
            text
        });
        console.log(`[Email] Sent email to ${to} with subject "${subject}"`);
    }
    catch (error) {
        console.error(`[Email Error] Failed to send email to ${to} (Subject: "${subject}"):`, error);
        if (process.env.NODE_ENV === 'production') {
            throw error;
        }
        console.warn(`[Email Warning] Non-production environment: proceeding despite email failure. Email text:\n${text}`);
    }
}
/**
 * Register a new user and issue tokens.
 * @param req The incoming request.
 * @param res The outgoing response.
 * @returns Promise resolving to the JSON response.
 * @throws AppError for validation or duplicate account errors.
 */
async function register(req, res) {
    try {
        const payload = auth_validator_1.registerSchema.parse(req.body);
        const duplicate = await User_model_1.User.findByEmail(payload.email);
        if (duplicate) {
            throw new errorHandler_middleware_1.AppError('Email already in use', 409, 'EMAIL_EXISTS');
        }
        const verifyToken = crypto_1.default.randomBytes(32).toString('hex');
        const verificationTokenHash = crypto_1.default.createHash('sha256').update(verifyToken).digest('hex');
        const isDev = process.env.NODE_ENV !== 'production';
        const user = await User_model_1.User.create({
            name: payload.name,
            email: payload.email,
            passwordHash: payload.password,
            role: payload.role,
            isVerified: isDev,
            isActive: true,
            verificationToken: verificationTokenHash,
            refreshTokens: []
        });
        let profileObj = null;
        if (payload.role === 'company' && payload.companyName) {
            profileObj = await Company_model_1.Company.create({
                userId: user._id,
                companyName: payload.companyName,
                verificationStatus: 'pending',
                totalChallenges: 0,
                totalHires: 0,
                rating: 0,
                socialLinks: {}
            });
        }
        else if (payload.role === 'innovator') {
            profileObj = await InnovatorProfile_model_1.InnovatorProfile.create({
                userId: user._id,
                bio: payload.bio || '',
                skills: payload.skills ?? [],
                portfolioLinks: [payload.portfolioUrl].filter(Boolean),
                totalWins: 0
            });
        }
        await sendMail(payload.email, 'Verify your email', `Use this verification token: ${verifyToken}`);
        const tokens = createAuthTokens(String(user._id), user.role, user.email);
        const refreshTokenHash = await bcryptjs_1.default.hash(tokens.refreshToken, 12);
        user.refreshTokens.push(refreshTokenHash);
        await user.save();
        setAuthCookies(res, tokens, user.role);
        res.status(201).json({
            success: true,
            message: 'Registration successful',
            data: {
                tokens,
                user: stripSensitiveUser(user.toObject(), profileObj),
                verifyToken: process.env.NODE_ENV !== 'production' ? verifyToken : undefined
            }
        });
    }
    catch (error) {
        if (error instanceof Error && error.name === 'ZodError') {
            throw (0, errorHandler_middleware_1.validationError)(error.message);
        }
        throw error instanceof Error ? error : new errorHandler_middleware_1.AppError('Registration failed', 500, 'REGISTRATION_FAILED');
    }
}
/**
 * Authenticate a user and issue a fresh token pair.
 * @param req The incoming request.
 * @param res The outgoing response.
 * @returns Promise resolving to the JSON response.
 * @throws AppError for invalid credentials or inactive accounts.
 */
async function login(req, res) {
    try {
        const payload = auth_validator_1.loginSchema.parse(req.body);
        const user = await User_model_1.User.findByEmail(payload.email);
        if (!user) {
            throw (0, errorHandler_middleware_1.unauthorized)('Invalid credentials');
        }
        if (!user.isVerified && process.env.NODE_ENV === 'production') {
            throw new errorHandler_middleware_1.AppError('Email is not verified', 403, 'EMAIL_NOT_VERIFIED');
        }
        if (!user.isActive) {
            throw new errorHandler_middleware_1.AppError('Account is inactive', 403, 'ACCOUNT_INACTIVE');
        }
        const isValid = await user.comparePassword(payload.password);
        if (!isValid) {
            throw (0, errorHandler_middleware_1.unauthorized)('Invalid credentials');
        }
        const tokens = createAuthTokens(String(user._id), user.role, user.email);
        const refreshTokenHash = await bcryptjs_1.default.hash(tokens.refreshToken, 12);
        user.refreshTokens.push(refreshTokenHash);
        await user.save();
        setAuthCookies(res, tokens, user.role);
        res.status(200).json({ success: true, message: 'Login successful', data: { tokens, user: stripSensitiveUser(user.toObject()) } });
    }
    catch (error) {
        if (error instanceof Error && error.name === 'ZodError') {
            throw (0, errorHandler_middleware_1.validationError)(error.message);
        }
        throw error instanceof Error ? error : new errorHandler_middleware_1.AppError('Login failed', 500, 'LOGIN_FAILED');
    }
}
/**
 * Logout by removing the presented refresh token hash from the account.
 * @param req The incoming request.
 * @param res The outgoing response.
 * @returns Promise resolving to the JSON response.
 * @throws AppError when the token is invalid or the account cannot be found.
 */
async function logout(req, res) {
    try {
        const payload = auth_validator_1.refreshTokenSchema.parse(req.body);
        const decoded = (0, jwt_utils_1.verifyRefreshToken)(payload.refreshToken);
        const user = await User_model_1.User.findById(decoded.userId).select('+refreshTokens');
        if (!user) {
            throw (0, errorHandler_middleware_1.unauthorized)('Invalid token');
        }
        user.refreshTokens = [];
        await user.save();
        clearAuthCookies(res);
        res.status(200).json({ success: true, message: 'Logged out successfully', data: null });
    }
    catch (error) {
        if (error instanceof Error && error.name === 'ZodError') {
            throw (0, errorHandler_middleware_1.validationError)(error.message);
        }
        throw error instanceof Error ? error : new errorHandler_middleware_1.AppError('Logout failed', 500, 'LOGOUT_FAILED');
    }
}
/**
 * Rotate refresh tokens and return a new pair.
 * @param req The incoming request.
 * @param res The outgoing response.
 * @returns Promise resolving to the JSON response.
 * @throws AppError when the refresh token is missing or invalid.
 */
async function refreshToken(req, res) {
    try {
        const payload = auth_validator_1.refreshTokenSchema.parse(req.body);
        const decoded = (0, jwt_utils_1.verifyRefreshToken)(payload.refreshToken);
        const user = await User_model_1.User.findById(decoded.userId).select('+refreshTokens');
        if (!user) {
            throw (0, errorHandler_middleware_1.unauthorized)('Invalid refresh token');
        }
        const matchedIndex = await Promise.all(user.refreshTokens.map(async (storedToken) => bcryptjs_1.default.compare(payload.refreshToken, storedToken)));
        const hasMatch = matchedIndex.some(Boolean);
        if (!hasMatch) {
            throw (0, errorHandler_middleware_1.unauthorized)('Refresh token revoked');
        }
        const tokens = createAuthTokens(String(user._id), user.role, user.email);
        const newHash = await bcryptjs_1.default.hash(tokens.refreshToken, 12);
        user.refreshTokens = [newHash];
        await user.save();
        setAuthCookies(res, tokens, user.role);
        res.status(200).json({ success: true, message: 'Token rotated', data: { tokens } });
    }
    catch (error) {
        if (error instanceof Error && error.name === 'ZodError') {
            throw (0, errorHandler_middleware_1.validationError)(error.message);
        }
        throw error instanceof Error ? error : new errorHandler_middleware_1.AppError('Refresh token failed', 500, 'REFRESH_FAILED');
    }
}
/**
 * Start the password reset flow.
 * @param req The incoming request.
 * @param res The outgoing response.
 * @returns Promise resolving to the JSON response.
 * @throws AppError if the account does not exist.
 */
async function forgotPassword(req, res) {
    try {
        const payload = auth_validator_1.forgotPasswordSchema.parse(req.body);
        const user = await User_model_1.User.findByEmail(payload.email);
        if (!user) {
            throw (0, errorHandler_middleware_1.unauthorized)('If the account exists, a reset email will be sent');
        }
        const token = crypto_1.default.randomBytes(32).toString('hex');
        await sendMail(payload.email, 'Reset your password', `Reset token: ${token}`);
        res.status(200).json({ success: true, message: 'Password reset email sent', data: { token } });
    }
    catch (error) {
        if (error instanceof Error && error.name === 'ZodError') {
            throw (0, errorHandler_middleware_1.validationError)(error.message);
        }
        throw error instanceof Error ? error : new errorHandler_middleware_1.AppError('Forgot password failed', 500, 'FORGOT_PASSWORD_FAILED');
    }
}
/**
 * Reset the password and revoke all active refresh tokens.
 * @param req The incoming request.
 * @param res The outgoing response.
 * @returns Promise resolving to the JSON response.
 * @throws AppError when the token is invalid or the account is missing.
 */
async function resetPassword(req, res) {
    try {
        const payload = auth_validator_1.resetPasswordSchema.parse(req.body);
        const user = await User_model_1.User.findById((0, jwt_utils_1.verifyRefreshToken)(payload.token).userId).select('+refreshTokens');
        if (!user) {
            throw (0, errorHandler_middleware_1.unauthorized)('Invalid reset token');
        }
        user.passwordHash = payload.password;
        user.refreshTokens = [];
        await user.save();
        res.status(200).json({ success: true, message: 'Password reset successful', data: null });
    }
    catch (error) {
        if (error instanceof Error && error.name === 'ZodError') {
            throw (0, errorHandler_middleware_1.validationError)(error.message);
        }
        throw error instanceof Error ? error : new errorHandler_middleware_1.AppError('Reset password failed', 500, 'RESET_PASSWORD_FAILED');
    }
}
/**
 * Verify an email address.
 * @param req The incoming request.
 * @param res The outgoing response.
 * @returns Promise resolving to the JSON response.
 * @throws AppError when the token is invalid or the account is missing.
 */
async function verifyEmail(req, res) {
    try {
        const params = auth_validator_1.verifyEmailSchema.parse({ token: req.params.token });
        const decoded = crypto_1.default.createHash('sha256').update(params.token).digest('hex');
        const user = await User_model_1.User.findOne({ verificationToken: decoded }).select('+refreshTokens');
        if (!user) {
            throw (0, errorHandler_middleware_1.unauthorized)('Invalid verification token');
        }
        user.isVerified = true;
        await user.save();
        res.status(200).json({ success: true, message: 'Email verified', data: null });
    }
    catch (error) {
        if (error instanceof Error && error.name === 'ZodError') {
            throw (0, errorHandler_middleware_1.validationError)(error.message);
        }
        throw error instanceof Error ? error : new errorHandler_middleware_1.AppError('Email verification failed', 500, 'VERIFY_EMAIL_FAILED');
    }
}
/**
 * Return the current authenticated user profile.
 * @param req The incoming request.
 * @param res The outgoing response.
 * @returns Promise resolving to the JSON response.
 * @throws AppError when authentication is missing.
 */
async function getMe(req, res) {
    try {
        if (!req.user) {
            throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
        }
        const user = await User_model_1.User.findById(req.user.userId).lean();
        if (!user) {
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
    catch (error) {
        throw error instanceof Error ? error : new errorHandler_middleware_1.AppError('Failed to load profile', 500, 'PROFILE_FAILED');
    }
}
/**
 * Return a public user profile by id along with their portfolios/wins.
 * @param req The incoming request.
 * @param res The outgoing response.
 * @returns Promise resolving to the JSON response.
 */
async function getUserProfileById(req, res) {
    try {
        const idOrUsername = req.params.id;
        let user = null;
        if (mongoose_1.default.Types.ObjectId.isValid(idOrUsername)) {
            user = await User_model_1.User.findById(idOrUsername).lean();
        }
        if (!user) {
            const targetName = idOrUsername.replace(/-/g, ' ');
            user = await User_model_1.User.findOne({ name: { $regex: '^' + targetName + '$', $options: 'i' } }).lean();
        }
        if (!user) {
            user = await User_model_1.User.findOne({ email: { $regex: '^' + idOrUsername + '@', $options: 'i' } }).lean();
        }
        if (!user) {
            const githubHandle = idOrUsername.replace(/^@/, '');
            const innovatorProfile = await InnovatorProfile_model_1.InnovatorProfile.findOne({
                portfolioLinks: { $elemMatch: { $regex: githubHandle, $options: 'i' } }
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
        const submissions = await Submission_model_1.Submission.find({ userId: user._id, status: 'winner' }).populate('challengeId').lean();
        res.status(200).json({
            success: true,
            message: 'User profile loaded',
            data: {
                user: stripSensitiveUser(user, profile),
                wins: submissions.map((s) => ({
                    id: String(s._id),
                    title: s.title,
                    challenge: s.challengeId,
                    score: s.score,
                    createdAt: s.createdAt
                }))
            }
        });
    }
    catch (error) {
        throw error instanceof Error ? error : new errorHandler_middleware_1.AppError('Failed to load user profile', 500, 'USER_PROFILE_FAILED');
    }
}
/**
 * Update the authenticated user's profile.
 * @param req The incoming request.
 * @param res The outgoing response.
 * @returns Promise resolving to the JSON response.
 */
async function updateProfile(req, res) {
    try {
        if (!req.user) {
            throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
        }
        const { name, avatar, avatarUrl, bio, skills, portfolioUrl, location, githubUrl } = req.body;
        const user = await User_model_1.User.findById(req.user.userId);
        if (!user) {
            throw (0, errorHandler_middleware_1.unauthorized)('User not found');
        }
        if (name && typeof name === 'string' && name.trim()) {
            user.name = name.trim();
        }
        const finalAvatar = avatar !== undefined ? avatar : avatarUrl;
        if (finalAvatar !== undefined) {
            user.avatar = typeof finalAvatar === 'string' ? finalAvatar.trim() : finalAvatar;
        }
        await user.save();
        let profileObj = null;
        if (user.role === 'innovator') {
            profileObj = await InnovatorProfile_model_1.InnovatorProfile.findOne({ userId: user._id });
            if (!profileObj) {
                profileObj = await InnovatorProfile_model_1.InnovatorProfile.create({
                    userId: user._id,
                    bio: bio || '',
                    skills: skills || [],
                    portfolioLinks: [portfolioUrl || githubUrl].filter(Boolean),
                    totalWins: 0
                });
            }
            else {
                if (bio !== undefined)
                    profileObj.bio = bio;
                if (skills !== undefined)
                    profileObj.skills = skills;
                if (portfolioUrl !== undefined || githubUrl !== undefined) {
                    profileObj.portfolioLinks = [portfolioUrl || githubUrl].filter(Boolean);
                }
                await profileObj.save();
            }
        }
        else if (user.role === 'company') {
            profileObj = await Company_model_1.Company.findOne({ userId: user._id });
            if (profileObj) {
                if (bio !== undefined)
                    profileObj.description = bio;
                if (location !== undefined)
                    profileObj.location = location;
                if (portfolioUrl !== undefined)
                    profileObj.website = portfolioUrl;
                await profileObj.save();
            }
        }
        res.status(200).json({
            success: true,
            message: 'Profile updated successfully',
            data: stripSensitiveUser(user.toObject(), profileObj?.toObject ? profileObj.toObject() : profileObj)
        });
    }
    catch (error) {
        throw error instanceof Error ? error : new errorHandler_middleware_1.AppError('Failed to update profile', 500, 'UPDATE_PROFILE_FAILED');
    }
}
