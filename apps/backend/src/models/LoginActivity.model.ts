/*
 * Purpose: Immutable security login and authentication event audit collection.
 * Never stores passwords, raw JWT tokens, refresh tokens, cookies, API keys, or DB credentials.
 */

import mongoose, { Schema, type Model } from 'mongoose';
import type { DeviceType, LoginEventType, LoginResult, SecuritySeverity, UserRole } from '@oim/shared';

export interface ILoginActivityDocument {
  _id: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId | null;
  sessionId?: mongoose.Types.ObjectId | null;
  name: string;
  email: string;
  role: UserRole | 'unknown';
  eventType: LoginEventType;
  result: LoginResult;
  failureReason?: string;
  browser: string;
  os: string;
  deviceType: DeviceType;
  ipMasked: string;
  ipHash: string;
  severity: SecuritySeverity;
  suspiciousReasons: string[];
  occurredAt: Date;
  logoutAt?: Date | null;
}

const retentionDaysRaw = Number(process.env.SECURITY_LOG_RETENTION_DAYS);
const retentionSeconds =
  (Number.isFinite(retentionDaysRaw) && retentionDaysRaw >= 7 && retentionDaysRaw <= 365
    ? Math.floor(retentionDaysRaw)
    : 90) *
  24 *
  60 *
  60;

const loginActivitySchema = new Schema<ILoginActivityDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    sessionId: { type: Schema.Types.ObjectId, ref: 'UserSession', default: null },
    name: { type: String, default: 'Unknown', trim: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    role: {
      type: String,
      enum: ['admin', 'company', 'innovator', 'unknown'],
      default: 'unknown',
      required: true
    },
    eventType: {
      type: String,
      enum: [
        'login_success',
        'login_failed',
        'logout',
        'session_expired',
        'session_revoked',
        'suspicious_login'
      ] satisfies LoginEventType[],
      required: true
    },
    result: {
      type: String,
      enum: ['success', 'failure', 'revoked', 'expired', 'alert'] satisfies LoginResult[],
      required: true
    },
    failureReason: { type: String },
    browser: { type: String, default: 'Unknown' },
    os: { type: String, default: 'Unknown' },
    deviceType: {
      type: String,
      enum: ['desktop', 'mobile', 'tablet', 'unknown'] satisfies DeviceType[],
      default: 'unknown'
    },
    ipMasked: { type: String, default: 'unknown' },
    ipHash: { type: String, default: 'unknown', select: false },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical'] satisfies SecuritySeverity[],
      default: 'info',
      required: true
    },
    suspiciousReasons: { type: [String], default: [] },
    occurredAt: { type: Date, default: Date.now, required: true },
    logoutAt: { type: Date, default: null }
  },
  { timestamps: false, versionKey: false }
);

loginActivitySchema.index({ occurredAt: -1 });
loginActivitySchema.index({ userId: 1, occurredAt: -1 });
loginActivitySchema.index({ email: 1, occurredAt: -1 });
loginActivitySchema.index({ eventType: 1, occurredAt: -1 });
loginActivitySchema.index({ ipHash: 1, eventType: 1, occurredAt: -1 });
loginActivitySchema.index({ sessionId: 1, eventType: 1 });
loginActivitySchema.index({ severity: 1, occurredAt: -1 });
// Automatic retention policy (default 90 days)
loginActivitySchema.index({ occurredAt: 1 }, { expireAfterSeconds: retentionSeconds });

export const LoginActivity = (mongoose.models.LoginActivity ||
  mongoose.model<ILoginActivityDocument>('LoginActivity', loginActivitySchema)) as unknown as Model<ILoginActivityDocument>;
