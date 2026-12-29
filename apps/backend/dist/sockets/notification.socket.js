"use strict";
/*
 * Purpose: Authenticated real-time notification Socket.io namespace.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.emitNotificationToUser = emitNotificationToUser;
exports.emitToUser = emitToUser;
exports.registerNotificationNamespace = registerNotificationNamespace;
const mongoose_1 = __importDefault(require("mongoose"));
const Notification_model_1 = require("../models/Notification.model");
const socketAuth_1 = require("./socketAuth");
let notificationNamespace = null;
function emitNotificationToUser(userId, notification) {
    notificationNamespace?.to(`user:${userId}`).emit('new_notification', notification);
}
function emitToUser(userId, event, payload) {
    notificationNamespace?.to(`user:${userId}`).emit(event, payload);
}
function registerNotificationNamespace(io) {
    const namespace = io.of('/notifications');
    notificationNamespace = namespace;
    namespace.use(socketAuth_1.authenticateSocket);
    namespace.on('connection', async (socket) => {
        const userId = String(socket.data.userId ?? '');
        await socket.join(`user:${userId}`);
        try {
            const unread = await Notification_model_1.Notification.find({ userId, isRead: false }).sort({ createdAt: -1 }).limit(20).lean();
            socket.emit('unread_notifications', unread);
        }
        catch {
            // Ignore transient query errors on connect
        }
        socket.on('mark_notification_read', async (notificationId) => {
            try {
                if (!mongoose_1.default.isValidObjectId(notificationId))
                    return;
                await Notification_model_1.Notification.findOneAndUpdate({ _id: notificationId, userId }, { isRead: true });
                socket.emit('notification_read', { notificationId });
            }
            catch {
                // Ignore
            }
        });
        socket.on('mark_all_read', async () => {
            try {
                await Notification_model_1.Notification.updateMany({ userId, isRead: false }, { isRead: true });
                socket.emit('bulk_read', { success: true });
            }
            catch {
                // Ignore
            }
        });
    });
}
