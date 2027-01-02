/*
 * Purpose: Authenticated real-time notification Socket.io namespace.
 */

import mongoose from 'mongoose';
import type { Server } from 'socket.io';
import { Notification } from '../models/Notification.model';
import { authenticateSocket } from './socketAuth';

let notificationNamespace: ReturnType<Server['of']> | null = null;

export function emitNotificationToUser(userId: string, notification: unknown): void {
  notificationNamespace?.to(`user:${userId}`).emit('new_notification', notification);
}

export function emitToUser(userId: string, event: string, payload: unknown): void {
  notificationNamespace?.to(`user:${userId}`).emit(event, payload);
}

/**
 * Disconnect any live notification sockets bound to a revoked session ID.
 */
export function disconnectSessionSockets(sessionId: string): void {
  if (!notificationNamespace || !sessionId) return;
  for (const [, socket] of notificationNamespace.sockets) {
    if (String(socket.data?.sid ?? '') === sessionId) {
      socket.emit('session_revoked', { sessionId });
      socket.disconnect(true);
    }
  }
}

export function registerNotificationNamespace(io: Server): void {
  const namespace = io.of('/notifications');
  notificationNamespace = namespace;
  namespace.use(authenticateSocket);

  namespace.on('connection', async (socket) => {
    const userId = String(socket.data.userId ?? '');
    socket.data.sid = socket.data.user?.sid ? String(socket.data.user.sid) : '';
    await socket.join(`user:${userId}`);

    try {
      const unread = await Notification.find({ userId, isRead: false }).sort({ createdAt: -1 }).limit(20).lean();
      socket.emit('unread_notifications', unread);
    } catch {
      // Ignore transient query errors on connect
    }

    socket.on('mark_notification_read', async (notificationId: string) => {
      try {
        if (!mongoose.isValidObjectId(notificationId)) return;
        await Notification.findOneAndUpdate({ _id: notificationId, userId }, { isRead: true });
        socket.emit('notification_read', { notificationId });
      } catch {
        // Ignore
      }
    });

    socket.on('mark_all_read', async () => {
      try {
        await Notification.updateMany({ userId, isRead: false }, { isRead: true });
        socket.emit('bulk_read', { success: true });
      } catch {
        // Ignore
      }
    });
  });
}
