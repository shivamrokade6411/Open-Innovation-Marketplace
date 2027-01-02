/*
 * Purpose: Immutable audit trail for administrative Security Center actions.
 */

import mongoose, { Schema, type Model } from 'mongoose';

export type AdminAuditAction =
  | 'view_security_overview'
  | 'view_login_activity'
  | 'view_sessions'
  | 'revoke_session'
  | 'revoke_all_user_sessions';

export interface IAdminAuditLogDocument {
  _id: mongoose.Types.ObjectId;
  adminId: mongoose.Types.ObjectId;
  adminEmail: string;
  action: AdminAuditAction;
  targetType: 'session' | 'user' | 'security_logs';
  targetId?: string | null;
  metadata: Record<string, unknown>;
  occurredAt: Date;
}

const adminAuditLogSchema = new Schema<IAdminAuditLogDocument>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    adminEmail: { type: String, required: true, lowercase: true, trim: true },
    action: {
      type: String,
      enum: [
        'view_security_overview',
        'view_login_activity',
        'view_sessions',
        'revoke_session',
        'revoke_all_user_sessions'
      ],
      required: true
    },
    targetType: {
      type: String,
      enum: ['session', 'user', 'security_logs'],
      required: true
    },
    targetId: { type: String, default: null },
    metadata: { type: Schema.Types.Mixed, default: {} },
    occurredAt: { type: Date, default: Date.now, required: true }
  },
  { timestamps: false, versionKey: false }
);

adminAuditLogSchema.index({ adminId: 1, occurredAt: -1 });
adminAuditLogSchema.index({ action: 1, occurredAt: -1 });
adminAuditLogSchema.index({ occurredAt: -1 });
// 180-day audit retention
adminAuditLogSchema.index({ occurredAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 180 });

export const AdminAuditLog = (mongoose.models.AdminAuditLog ||
  mongoose.model<IAdminAuditLogDocument>('AdminAuditLog', adminAuditLogSchema)) as unknown as Model<IAdminAuditLogDocument>;
