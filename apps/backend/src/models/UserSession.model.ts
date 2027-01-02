/*
 * Purpose: Verifiable user session persistence model for active session monitoring and revocation.
 * Never stores raw JWT tokens, refresh tokens, passwords, or cookies.
 */

import mongoose, { Schema, type Model } from 'mongoose';
import type { DeviceType, SessionStatus, UserRole } from '@oim/shared';

export interface IUserSessionDocument {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  role: UserRole;
  refreshTokenHash: string;
  browser: string;
  os: string;
  deviceType: DeviceType;
  ipMasked: string;
  ipHash: string;
  status: SessionStatus;
  startedAt: Date;
  lastActivityAt: Date;
  expiresAt: Date;
  endedAt?: Date | null;
  revokedBy?: mongoose.Types.ObjectId | null;
  revokeReason?: string;
}

const userSessionSchema = new Schema<IUserSessionDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    role: {
      type: String,
      enum: ['admin', 'company', 'innovator'] satisfies UserRole[],
      required: true
    },
    refreshTokenHash: { type: String, required: true, select: false },
    browser: { type: String, default: 'Unknown' },
    os: { type: String, default: 'Unknown' },
    deviceType: {
      type: String,
      enum: ['desktop', 'mobile', 'tablet', 'unknown'] satisfies DeviceType[],
      default: 'unknown'
    },
    ipMasked: { type: String, default: 'unknown' },
    ipHash: { type: String, default: 'unknown', select: false },
    status: {
      type: String,
      enum: ['active', 'logged_out', 'expired', 'revoked'] satisfies SessionStatus[],
      default: 'active',
      required: true
    },
    startedAt: { type: Date, default: Date.now, required: true },
    lastActivityAt: { type: Date, default: Date.now, required: true },
    expiresAt: { type: Date, required: true },
    endedAt: { type: Date, default: null },
    revokedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    revokeReason: { type: String }
  },
  { timestamps: false, versionKey: false }
);

userSessionSchema.index({ userId: 1, status: 1, expiresAt: 1 });
userSessionSchema.index({ status: 1, expiresAt: 1 });
userSessionSchema.index({ startedAt: -1 });
// Automatically remove sessions 30 days after their expiration date for audit correlation
userSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export const UserSession = (mongoose.models.UserSession ||
  mongoose.model<IUserSessionDocument>('UserSession', userSessionSchema)) as unknown as Model<IUserSessionDocument>;
