/*
 * Purpose: User persistence model and auth helpers.
 */

import bcrypt from 'bcryptjs';
import mongoose, { Schema, type HydratedDocument, type Model } from 'mongoose';
import type { IJWTPayload, IUser, UserRole } from '@oim/shared';
import { generateAccessToken, generateRefreshToken } from '../utils/jwt.utils';

export interface IUserMethods {
  comparePassword(password: string): Promise<boolean>;
  generateAccessToken(): string;
  generateRefreshToken(): string;
  fullProfile(): string;
}

export interface IUserDocument extends Omit<IUser, 'refreshTokens' | 'verificationToken'> {
  verificationToken?: string;
  verificationTokenExpires?: Date;
  passwordResetToken?: string;
  passwordResetExpires?: Date;
  refreshTokens: string[];
}

export interface IUserModel extends Model<IUserDocument, object, IUserMethods> {
  findByEmail(email: string): Promise<HydratedDocument<IUserDocument, IUserMethods> | null>;
}

const userSchema = new Schema<IUserDocument, IUserModel, IUserMethods>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['admin', 'company', 'innovator'] satisfies UserRole[], required: true, default: 'innovator', index: true },
    avatar: { type: String, default: '' },
    innovationScore: { type: Number, default: 0 },
    isVerified: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    verificationToken: { type: String, select: false },
    verificationTokenExpires: { type: Date, select: false },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    refreshTokens: { type: [String], default: [], select: false }
  },
  { timestamps: true }
);

userSchema.index({ innovationScore: -1 });
userSchema.index({ passwordResetToken: 1 }, { sparse: true });
userSchema.index({ verificationToken: 1 }, { sparse: true });

userSchema.pre('save', async function hashPassword(next): Promise<void> {
  try {
    if (!this.isModified('passwordHash')) {
      return next();
    }
    if (!this.passwordHash) {
      return next(new Error('Password hash is required'));
    }
    const salt = await bcrypt.genSalt(12);
    this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
    return next();
  } catch (error: unknown) {
    return next(error instanceof Error ? error : new Error('Failed to hash password'));
  }
});

userSchema.methods.comparePassword = async function comparePassword(password: string): Promise<boolean> {
  return bcrypt.compare(password, this.passwordHash);
};

userSchema.methods.generateAccessToken = function generateAccessTokenForUser(): string {
  const payload: IJWTPayload = {
    userId: String(this._id),
    role: this.role,
    email: this.email,
    type: 'access'
  };
  return generateAccessToken(payload);
};

userSchema.methods.generateRefreshToken = function generateRefreshTokenForUser(): string {
  const payload: IJWTPayload = {
    userId: String(this._id),
    role: this.role,
    email: this.email,
    type: 'refresh'
  };
  return generateRefreshToken(payload);
};

userSchema.methods.fullProfile = function fullProfileMethod(): string {
  return `${this.name} (${this.role})`;
};

userSchema.static('findByEmail', async function findByEmail(email: string): Promise<HydratedDocument<IUserDocument, IUserMethods> | null> {
  return this.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash +refreshTokens').exec();
});

export const User = (mongoose.models.User || mongoose.model<IUserDocument, IUserModel>('User', userSchema)) as unknown as IUserModel;
