/*
 * Purpose: Nodemailer transport configuration for transactional email.
 */

import nodemailer, { type Transporter } from 'nodemailer';

let cachedTransport: Transporter | null = null;

export function isEmailConfigured(): boolean {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  return Boolean(host && user && pass);
}

export function getEmailTransport(): Transporter | null {
  if (!isEmailConfigured()) {
    return null;
  }
  if (!cachedTransport) {
    const port = Number(process.env.SMTP_PORT ?? 587);
    cachedTransport = nodemailer.createTransport({
      host: process.env.SMTP_HOST!.trim(),
      port,
      secure: port === 465,
      auth: {
        user: process.env.SMTP_USER!.trim(),
        pass: process.env.SMTP_PASS!.trim()
      }
    });
  }
  return cachedTransport;
}

export async function sendTransactionalEmail(options: {
  to: string;
  subject: string;
  text: string;
  html?: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const transport = getEmailTransport();
  if (!transport) {
    return { sent: false, reason: 'SMTP is not configured' };
  }

  await transport.sendMail({
    from: process.env.SMTP_FROM ?? process.env.SMTP_USER ?? 'no-reply@openinnovationmarketplace.com',
    to: options.to,
    subject: options.subject,
    text: options.text,
    html: options.html
  });

  return { sent: true };
}
