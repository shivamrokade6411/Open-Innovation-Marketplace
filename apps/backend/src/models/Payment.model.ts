/*
 * Purpose: Payment persistence model.
 * Author: Copilot
 * Date: 2026-06-28
 */

import mongoose, { Schema } from 'mongoose';
import type { IPayment } from '@oim/shared';

const paymentSchema = new Schema<any>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: { type: String, enum: ['subscription', 'prize', 'withdrawal'], required: true },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    status: { type: String, enum: ['pending', 'success', 'failed', 'refunded', 'funded', 'held', 'released'], default: 'pending', index: true },
    gateway: { type: String, enum: ['razorpay', 'stripe'], required: true },
    gatewayOrderId: { type: String, unique: true, sparse: true },
    gatewayPaymentId: { type: String, sparse: true },
    gatewaySignature: { type: String, select: false },
    metadata: { type: Map, of: Schema.Types.Mixed, default: {} }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const Payment: mongoose.Model<IPayment> = mongoose.models.Payment || mongoose.model<IPayment>('Payment', paymentSchema);
