/*
 * Purpose: Authenticated real-time chat and workspace collaboration Socket.io namespace.
 * Enforces conversation participant and workspace membership authorization on every event.
 */

import mongoose from 'mongoose';
import type { Server } from 'socket.io';
import { Conversation, Message } from '../models/Message.model';
import { Submission } from '../models/Submission.model';
import { Challenge } from '../models/Challenge.model';
import { Company } from '../models/Company.model';
import { Team } from '../models/Team.model';
import { isRedisAvailable, getRedisClient } from '../config/redis';
import { authenticateSocket } from './socketAuth';

async function canAccessConversation(conversationId: string, userId: string): Promise<boolean> {
  if (!mongoose.isValidObjectId(conversationId)) return false;
  const convo = await Conversation.findById(conversationId).select('participants').lean();
  if (!convo) return false;
  return (convo.participants ?? []).some((p: any) => String(p) === userId);
}

async function canAccessWorkspace(submissionId: string, userId: string, role: string): Promise<boolean> {
  if (!mongoose.isValidObjectId(submissionId)) return false;
  const submission = await Submission.findById(submissionId).select('userId challengeId').lean();
  if (!submission) return false;
  if (role === 'admin' || String(submission.userId) === userId) return true;

  const team = await Team.findOne({ submissionId, 'members.userId': userId, status: { $ne: 'disbanded' } })
    .select('_id')
    .lean();
  if (team) return true;

  const challenge = (await Challenge.findById(submission.challengeId)
    .select('companyId assignedReviewers')
    .lean()) as any;
  if (
    Array.isArray(challenge?.assignedReviewers) &&
    challenge.assignedReviewers.some((id: any) => String(id) === userId)
  ) {
    return true;
  }

  if (role === 'company') {
    const company = await Company.findOne({ userId }).select('_id').lean();
    return Boolean(challenge && company && String(challenge.companyId) === String(company._id));
  }
  return false;
}

export function registerChatNamespace(io: Server): void {
  const namespace = io.of('/chat');
  namespace.use(authenticateSocket);

  // Track active socket IDs per user to handle multiple browser tabs accurately
  const localPresence = new Map<string, Set<string>>();

  namespace.on('connection', (socket) => {
    const userId = String(socket.data.userId ?? '');
    const userRole = String(socket.data.user?.role ?? '');

    let tabSet = localPresence.get(userId);
    const wasOffline = !tabSet || tabSet.size === 0;
    if (!tabSet) {
      tabSet = new Set<string>();
      localPresence.set(userId, tabSet);
    }
    tabSet.add(socket.id);

    if (isRedisAvailable()) {
      void getRedisClient().sAdd(`presence:sockets:${userId}`, socket.id).catch(() => undefined);
      void getRedisClient().expire(`presence:sockets:${userId}`, 3600).catch(() => undefined);
    }
    if (wasOffline) {
      socket.broadcast.emit('user_online', { userId });
    }

    socket.on('join_conversation', async (conversationId: string) => {
      try {
        if (await canAccessConversation(conversationId, userId)) {
          await socket.join(conversationId);
        } else {
          socket.emit('error_event', { message: 'Forbidden: cannot join this conversation' });
        }
      } catch {
        socket.emit('error_event', { message: 'Failed to join conversation' });
      }
    });

    socket.on('join_workspace', async (submissionId: string) => {
      try {
        if (await canAccessWorkspace(submissionId, userId, userRole)) {
          await socket.join(`workspace:${submissionId}`);
        } else {
          socket.emit('error_event', { message: 'Forbidden: cannot join this workspace' });
        }
      } catch {
        socket.emit('error_event', { message: 'Failed to join workspace' });
      }
    });

    socket.on('leave_conversation', (conversationId: string) => {
      void socket.leave(conversationId);
    });

    socket.on('leave_workspace', (submissionId: string) => {
      void socket.leave(`workspace:${submissionId}`);
    });

    socket.on('send_message', async (payload: { conversationId: string; content: string; type?: string }) => {
      try {
        if (!payload?.conversationId || !payload?.content?.trim()) return;
        if (!(await canAccessConversation(payload.conversationId, userId))) {
          socket.emit('error_event', { message: 'Forbidden: cannot message in this conversation' });
          return;
        }
        const convo = await Conversation.findById(payload.conversationId).select('participants').lean();
        const receiverId =
          (convo?.participants ?? []).map(String).find((id: string) => id !== userId) ?? userId;
        const content = payload.content.trim().slice(0, 4000);

        const message = await Message.create({
          conversationId: payload.conversationId,
          senderId: userId,
          receiverId,
          content,
          type: 'text',
          isRead: false,
          isDeleted: false
        });
        await Conversation.findByIdAndUpdate(payload.conversationId, {
          lastMessage: content.slice(0, 120),
          lastActivity: new Date(),
          $inc: { [`unreadCounts.${receiverId}`]: 1 }
        });
        const populated = await Message.findById(message._id).populate('senderId', 'name avatar role').lean();
        namespace.to(payload.conversationId).emit('message_received', populated);
      } catch {
        socket.emit('error_event', { message: 'Failed to send message' });
      }
    });

    socket.on('typing_start', (conversationId: string) => {
      if (socket.rooms.has(conversationId)) {
        socket.to(conversationId).emit('user_typing', { userId });
      }
    });

    socket.on('typing_stop', (conversationId: string) => {
      if (socket.rooms.has(conversationId)) {
        socket.to(conversationId).emit('user_stopped_typing', { userId });
      }
    });

    socket.on('workspace_typing', (payload: { submissionId: string; userName: string; isTyping: boolean }) => {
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

    socket.on('mark_read', async (conversationId: string) => {
      try {
        if (!(await canAccessConversation(conversationId, userId))) return;
        await Message.updateMany({ conversationId, receiverId: userId, isRead: false }, { isRead: true });
        await Conversation.findByIdAndUpdate(conversationId, { $set: { [`unreadCounts.${userId}`]: 0 } });
        namespace.to(conversationId).emit('message_read', { conversationId, userId });
      } catch {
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
      if (isRedisAvailable()) {
        void getRedisClient().sRem(`presence:sockets:${userId}`, socket.id).catch(() => undefined);
      }
    });
  });
}
