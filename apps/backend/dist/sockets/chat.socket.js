"use strict";
/*
 * Purpose: Authenticated real-time chat and workspace collaboration Socket.io namespace.
 * Enforces conversation participant and workspace membership authorization on every event.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerChatNamespace = registerChatNamespace;
const mongoose_1 = __importDefault(require("mongoose"));
const Message_model_1 = require("../models/Message.model");
const Submission_model_1 = require("../models/Submission.model");
const Challenge_model_1 = require("../models/Challenge.model");
const Company_model_1 = require("../models/Company.model");
const Team_model_1 = require("../models/Team.model");
const redis_1 = require("../config/redis");
const socketAuth_1 = require("./socketAuth");
async function canAccessConversation(conversationId, userId) {
    if (!mongoose_1.default.isValidObjectId(conversationId))
        return false;
    const convo = await Message_model_1.Conversation.findById(conversationId).select('participants').lean();
    if (!convo)
        return false;
    return (convo.participants ?? []).some((p) => String(p) === userId);
}
async function canAccessWorkspace(submissionId, userId, role) {
    if (!mongoose_1.default.isValidObjectId(submissionId))
        return false;
    const submission = await Submission_model_1.Submission.findById(submissionId).select('userId challengeId').lean();
    if (!submission)
        return false;
    if (role === 'admin' || String(submission.userId) === userId)
        return true;
    const team = await Team_model_1.Team.findOne({ submissionId, 'members.userId': userId, status: { $ne: 'disbanded' } })
        .select('_id')
        .lean();
    if (team)
        return true;
    const challenge = (await Challenge_model_1.Challenge.findById(submission.challengeId)
        .select('companyId assignedReviewers')
        .lean());
    if (Array.isArray(challenge?.assignedReviewers) &&
        challenge.assignedReviewers.some((id) => String(id) === userId)) {
        return true;
    }
    if (role === 'company') {
        const company = await Company_model_1.Company.findOne({ userId }).select('_id').lean();
        return Boolean(challenge && company && String(challenge.companyId) === String(company._id));
    }
    return false;
}
function registerChatNamespace(io) {
    const namespace = io.of('/chat');
    namespace.use(socketAuth_1.authenticateSocket);
    // Track active socket IDs per user to handle multiple browser tabs accurately
    const localPresence = new Map();
    namespace.on('connection', (socket) => {
        const userId = String(socket.data.userId ?? '');
        const userRole = String(socket.data.user?.role ?? '');
        let tabSet = localPresence.get(userId);
        const wasOffline = !tabSet || tabSet.size === 0;
        if (!tabSet) {
            tabSet = new Set();
            localPresence.set(userId, tabSet);
        }
        tabSet.add(socket.id);
        if ((0, redis_1.isRedisAvailable)()) {
            void (0, redis_1.getRedisClient)().sAdd(`presence:sockets:${userId}`, socket.id).catch(() => undefined);
            void (0, redis_1.getRedisClient)().expire(`presence:sockets:${userId}`, 3600).catch(() => undefined);
        }
        if (wasOffline) {
            socket.broadcast.emit('user_online', { userId });
        }
        socket.on('join_conversation', async (conversationId) => {
            try {
                if (await canAccessConversation(conversationId, userId)) {
                    await socket.join(conversationId);
                }
                else {
                    socket.emit('error_event', { message: 'Forbidden: cannot join this conversation' });
                }
            }
            catch {
                socket.emit('error_event', { message: 'Failed to join conversation' });
            }
        });
        socket.on('join_workspace', async (submissionId) => {
            try {
                if (await canAccessWorkspace(submissionId, userId, userRole)) {
                    await socket.join(`workspace:${submissionId}`);
                }
                else {
                    socket.emit('error_event', { message: 'Forbidden: cannot join this workspace' });
                }
            }
            catch {
                socket.emit('error_event', { message: 'Failed to join workspace' });
            }
        });
        socket.on('leave_conversation', (conversationId) => {
            void socket.leave(conversationId);
        });
        socket.on('leave_workspace', (submissionId) => {
            void socket.leave(`workspace:${submissionId}`);
        });
        socket.on('send_message', async (payload) => {
            try {
                if (!payload?.conversationId || !payload?.content?.trim())
                    return;
                if (!(await canAccessConversation(payload.conversationId, userId))) {
                    socket.emit('error_event', { message: 'Forbidden: cannot message in this conversation' });
                    return;
                }
                const convo = await Message_model_1.Conversation.findById(payload.conversationId).select('participants').lean();
                const receiverId = (convo?.participants ?? []).map(String).find((id) => id !== userId) ?? userId;
                const content = payload.content.trim().slice(0, 4000);
                const message = await Message_model_1.Message.create({
                    conversationId: payload.conversationId,
                    senderId: userId,
                    receiverId,
                    content,
                    type: 'text',
                    isRead: false,
                    isDeleted: false
                });
                await Message_model_1.Conversation.findByIdAndUpdate(payload.conversationId, {
                    lastMessage: content.slice(0, 120),
                    lastActivity: new Date(),
                    $inc: { [`unreadCounts.${receiverId}`]: 1 }
                });
                const populated = await Message_model_1.Message.findById(message._id).populate('senderId', 'name avatar role').lean();
                namespace.to(payload.conversationId).emit('message_received', populated);
            }
            catch {
                socket.emit('error_event', { message: 'Failed to send message' });
            }
        });
        socket.on('typing_start', (conversationId) => {
            if (socket.rooms.has(conversationId)) {
                socket.to(conversationId).emit('user_typing', { userId });
            }
        });
        socket.on('typing_stop', (conversationId) => {
            if (socket.rooms.has(conversationId)) {
                socket.to(conversationId).emit('user_stopped_typing', { userId });
            }
        });
        socket.on('workspace_typing', (payload) => {
            const room = `workspace:${payload?.submissionId}`;
            if (socket.rooms.has(room)) {
                socket.to(room).emit('workspace_user_typing', {
                    userId,
                    userName: payload.userName,
                    isTyping: Boolean(payload.isTyping)
                });
            }
        });
        // Note: Workspace comments and activities must be created via authenticated REST APIs
        // (which persist to MongoDB first and then broadcast to the room). Direct unpersisted
        // socket relays are intentionally disabled so MongoDB remains the single source of truth.
        socket.on('mark_read', async (conversationId) => {
            try {
                if (!(await canAccessConversation(conversationId, userId)))
                    return;
                await Message_model_1.Message.updateMany({ conversationId, receiverId: userId, isRead: false }, { isRead: true });
                await Message_model_1.Conversation.findByIdAndUpdate(conversationId, { $set: { [`unreadCounts.${userId}`]: 0 } });
                namespace.to(conversationId).emit('message_read', { conversationId, userId });
            }
            catch {
                // Ignore transient errors
            }
        });
        socket.on('disconnect', () => {
            const activeSet = localPresence.get(userId);
            if (activeSet) {
                activeSet.delete(socket.id);
                if (activeSet.size === 0) {
                    localPresence.delete(userId);
                    socket.broadcast.emit('user_offline', { userId });
                }
            }
            if ((0, redis_1.isRedisAvailable)()) {
                void (0, redis_1.getRedisClient)().sRem(`presence:sockets:${userId}`, socket.id).catch(() => undefined);
            }
        });
    });
}
