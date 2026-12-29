"use strict";
/*
 * Purpose: JWT signing and verification helpers for secure auth flows.
 * Reads secrets lazily so dotenv is guaranteed to be loaded first, and
 * fails fast in production if secrets are missing or too weak.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashToken = hashToken;
exports.generateOpaqueToken = generateOpaqueToken;
exports.generateAccessToken = generateAccessToken;
exports.generateRefreshToken = generateRefreshToken;
exports.verifyAccessToken = verifyAccessToken;
exports.verifyRefreshToken = verifyRefreshToken;
exports.decodeJwt = decodeJwt;
const crypto_1 = __importDefault(require("crypto"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
let ephemeralDevAccessSecret = null;
let ephemeralDevRefreshSecret = null;
function getSecret(envName) {
    const configured = process.env[envName]?.trim();
    const isProduction = process.env.NODE_ENV === 'production';
    if (configured && configured.length >= 16) {
        return configured;
    }
    if (isProduction) {
        throw new Error(`${envName} must be set to a strong secret (at least 16 characters) in production`);
    }
    // Generate an ephemeral cryptographically random secret per process in dev/test if unset
    if (envName === 'JWT_ACCESS_SECRET') {
        if (!ephemeralDevAccessSecret) {
            ephemeralDevAccessSecret = crypto_1.default.randomBytes(48).toString('hex');
            if (process.env.NODE_ENV !== 'test') {
                console.warn(`[Security Warning] ${envName} is unset or too short; using an ephemeral random secret for this dev session.`);
            }
        }
        return ephemeralDevAccessSecret;
    }
    if (!ephemeralDevRefreshSecret) {
        ephemeralDevRefreshSecret = crypto_1.default.randomBytes(48).toString('hex');
        if (process.env.NODE_ENV !== 'test') {
            console.warn(`[Security Warning] ${envName} is unset or too short; using an ephemeral random secret for this dev session.`);
        }
    }
    return ephemeralDevRefreshSecret;
}
function hashToken(token) {
    return crypto_1.default.createHash('sha256').update(token).digest('hex');
}
function generateOpaqueToken(bytes = 32) {
    return crypto_1.default.randomBytes(bytes).toString('hex');
}
function generateAccessToken(payload) {
    const expiry = process.env.JWT_ACCESS_EXPIRY ?? '15m';
    const options = { algorithm: 'HS256', expiresIn: expiry };
    return jsonwebtoken_1.default.sign({ ...payload, type: 'access' }, getSecret('JWT_ACCESS_SECRET'), options);
}
function generateRefreshToken(payload) {
    const expiry = process.env.JWT_REFRESH_EXPIRY ?? '7d';
    const jti = crypto_1.default.randomUUID();
    const options = { algorithm: 'HS256', expiresIn: expiry };
    return jsonwebtoken_1.default.sign({ ...payload, type: 'refresh', jti }, getSecret('JWT_REFRESH_SECRET'), options);
}
function verifyAccessToken(token) {
    const decoded = jsonwebtoken_1.default.verify(token, getSecret('JWT_ACCESS_SECRET'), { algorithms: ['HS256'] });
    if (decoded.type && decoded.type !== 'access') {
        throw new jsonwebtoken_1.default.JsonWebTokenError('Invalid token type');
    }
    return decoded;
}
function verifyRefreshToken(token) {
    const decoded = jsonwebtoken_1.default.verify(token, getSecret('JWT_REFRESH_SECRET'), { algorithms: ['HS256'] });
    if (decoded.type !== 'refresh') {
        throw new jsonwebtoken_1.default.JsonWebTokenError('Invalid refresh token type');
    }
    return decoded;
}
function decodeJwt(token) {
    try {
        return jsonwebtoken_1.default.decode(token);
    }
    catch {
        return null;
    }
}
