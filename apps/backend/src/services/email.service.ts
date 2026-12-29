/*
 * Purpose: Transactional email service wrapper.
 */

import { isEmailConfigured, sendTransactionalEmail } from '../config/email';

export async function sendMail(to: string, subject: string, text: string, html?: string): Promise<boolean> {
  if (!isEmailConfigured()) {
    console.warn(`[Email] SMTP not configured; skipped sending "${subject}"`);
    return false;
  }
  const result = await sendTransactionalEmail({ to, subject, text, html });
  return result.sent;
}
