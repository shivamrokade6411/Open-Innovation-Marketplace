"use strict";
/*
 * Purpose: Transactional email service wrapper.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendMail = sendMail;
const email_1 = require("../config/email");
async function sendMail(to, subject, text, html) {
    if (!(0, email_1.isEmailConfigured)()) {
        console.warn(`[Email] SMTP not configured; skipped sending "${subject}"`);
        return false;
    }
    const result = await (0, email_1.sendTransactionalEmail)({ to, subject, text, html });
    return result.sent;
}
