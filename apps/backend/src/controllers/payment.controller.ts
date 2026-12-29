/*
 * Purpose: Payment endpoints intentionally disabled until a verified payment provider
 * (Stripe / Razorpay with signed webhook verification) is configured.
 * Never accepts fake webhooks or marks unverified transactions successful.
 */

import type { Request, Response } from 'express';
import { AppError } from '../middleware/errorHandler.middleware';

const PAYMENTS_DISABLED_MESSAGE =
  'Payments are currently disabled in this version. Verified Stripe/Razorpay integration will be enabled in a future release.';

export async function createCheckoutSession(_req: Request, _res: Response): Promise<void> {
  throw new AppError(PAYMENTS_DISABLED_MESSAGE, 503, 'PAYMENTS_DISABLED');
}

export async function mockStripeWebhook(_req: Request, _res: Response): Promise<void> {
  throw new AppError('Payment webhooks are disabled until provider signature verification is configured.', 503, 'WEBHOOK_DISABLED');
}

export async function releasePrizeFunds(_req: Request, _res: Response): Promise<void> {
  throw new AppError(PAYMENTS_DISABLED_MESSAGE, 503, 'PAYMENTS_DISABLED');
}

export async function refundPrizeFunds(_req: Request, _res: Response): Promise<void> {
  throw new AppError(PAYMENTS_DISABLED_MESSAGE, 503, 'PAYMENTS_DISABLED');
}
