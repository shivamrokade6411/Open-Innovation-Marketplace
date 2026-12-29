/*
 * Purpose: Payment service placeholder — disabled until real signed provider integration is configured.
 */

import { AppError } from '../middleware/errorHandler.middleware';

export async function createRazorpayOrder(): Promise<never> {
  throw new AppError('Payments are currently disabled.', 503, 'PAYMENTS_DISABLED');
}

export function verifyRazorpaySignature(): boolean {
  return false;
}

export async function createStripePaymentIntent(): Promise<never> {
  throw new AppError('Payments are currently disabled.', 503, 'PAYMENTS_DISABLED');
}

export async function confirmPayment(): Promise<never> {
  throw new AppError('Payments are currently disabled.', 503, 'PAYMENTS_DISABLED');
}

export async function initiateRefund(): Promise<never> {
  throw new AppError('Payments are currently disabled.', 503, 'PAYMENTS_DISABLED');
}

export async function disbursePrize(): Promise<never> {
  throw new AppError('Payments are currently disabled.', 503, 'PAYMENTS_DISABLED');
}
