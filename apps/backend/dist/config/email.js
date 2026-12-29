"use strict";
/*
 * Purpose: Nodemailer transport configuration for transactional email.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.isEmailConfigured = isEmailConfigured;
exports.getEmailTransport = getEmailTransport;
exports.sendTransactionalEmail = sendTransactionalEmail;
const nodemailer_1 = __importDefault(require("nodemailer"));
let cachedTransport = null;
function isEmailConfigured() {
    const host = process.env.SMTP_HOST?.trim();
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS?.trim();
    return Boolean(host && user && pass);
}
function getEmailTransport() {
    if (!isEmailConfigured()) {
        return null;
    }
    if (!cachedTransport) {
        const port = Number(process.env.SMTP_PORT ?? 587);
        cachedTransport = nodemailer_1.default.createTransport({
            host: process.env.SMTP_HOST.trim(),
            port,
            secure: port === 465,
            auth: {
                user: process.env.SMTP_USER.trim(),
                pass: process.env.SMTP_PASS.trim()
            }
        });
    }
    return cachedTransport;
}
async function sendTransactionalEmail(options) {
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
