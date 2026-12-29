"use strict";
/*
 * Purpose: Payment service placeholder — disabled until real signed provider integration is configured.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.createRazorpayOrder = createRazorpayOrder;
exports.verifyRazorpaySignature = verifyRazorpaySignature;
exports.createStripePaymentIntent = createStripePaymentIntent;
exports.confirmPayment = confirmPayment;
exports.initiateRefund = initiateRefund;
exports.disbursePrize = disbursePrize;
const errorHandler_middleware_1 = require("../middleware/errorHandler.middleware");
async function createRazorpayOrder() {
    throw new errorHandler_middleware_1.AppError('Payments are currently disabled.', 503, 'PAYMENTS_DISABLED');
}
function verifyRazorpaySignature() {
    return false;
}
async function createStripePaymentIntent() {
    throw new errorHandler_middleware_1.AppError('Payments are currently disabled.', 503, 'PAYMENTS_DISABLED');
}
async function confirmPayment() {
    throw new errorHandler_middleware_1.AppError('Payments are currently disabled.', 503, 'PAYMENTS_DISABLED');
}
async function initiateRefund() {
    throw new errorHandler_middleware_1.AppError('Payments are currently disabled.', 503, 'PAYMENTS_DISABLED');
}
async function disbursePrize() {
    throw new errorHandler_middleware_1.AppError('Payments are currently disabled.', 503, 'PAYMENTS_DISABLED');
}
