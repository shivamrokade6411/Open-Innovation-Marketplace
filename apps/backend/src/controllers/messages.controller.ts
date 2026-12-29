/*
 * Purpose: Real-time direct messaging & conversations REST controller (MongoDB persisted).
 */

import mongoose from 'mongoose';
import type { Request, Response } from 'express';
import { Conversation, Message } from '../models/Message.model';
import { User } from '../models/User.model';
import { createNotification } from '../services/notification.service';
import { forbidden, notFound, unauthorized, validationError } from '../middleware/errorHandler.middleware';
import { parsePagination, safeRegex } from '../utils/security.utils';

export async function getConversations(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const userId = req.user.userId;

  const conversations = await Conversation.find({ participants: userId })
    .populate('participants', 'name avatar role')
    .sort({ lastActivity: -1 })
    .limit(50)
    .lean();

  const data = conversations.map((c: any) => {
    const unread =
      c.unreadCounts instanceof Map
        ? c.unreadCounts.get(userId) ?? 0
        : (c.unreadCounts?.[userId] ?? 0);
    return {
      ...c,
      unreadCount: unread
    };
  });

  res.status(200).json({ success: true, data });
}

export async function startOrGetConversation(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const { recipientId } = req.body ?? {};
  if (!recipientId || !mongoose.isValidObjectId(recipientId)) {
    throw validationError('A valid recipientId is required');
  }
  if (String(recipientId) === req.user.userId) {
    throw validationError('Cannot start a conversation with yourself');
  }

  const recipient = await User.findById(recipientId).select('_id name avatar role').lean();
  if (!recipient) throw notFound('Recipient user not found');

  let conversation = await Conversation.findOne({
    participants: { $all: [req.user.userId, recipientId], $size: 2 }
  }).populate('participants', 'name avatar role');

  if (!conversation) {
    conversation = await Conversation.create({
      participants: [req.user.userId, recipientId],
      lastMessage: '',
      lastActivity: new Date(),
      unreadCounts: new Map([[req.user.userId, 0], [String(recipientId), 0]])
    });
    conversation = await conversation.populate('participants', 'name avatar role');
  }

  res.status(200).json({ success: true, data: conversation });
}

export async function getConversationMessages(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const { conversationId } = req.params;
  if (!mongoose.isValidObjectId(conversationId)) throw validationError('Invalid conversation ID');

  const conversation = await Conversation.findById(conversationId).lean();
  if (!conversation) throw notFound('Conversation not found');

  const isParticipant = (conversation.participants ?? []).some((p: any) => String(p) === req.user?.userId);
  if (!isParticipant) throw forbidden('You are not a participant in this conversation');

  const { page, limit, skip } = parsePagination(req.query.page, req.query.limit, 50, 100);
  const [total, messages] = await Promise.all([
    Message.countDocuments({ conversationId, isDeleted: false }),
    Message.find({ conversationId, isDeleted: false })
      .populate('senderId', 'name avatar role')
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .lean()
  ]);

  // Mark messages sent to current user as read
  await Message.updateMany(
    { conversationId, receiverId: req.user.userId, isRead: false },
    { isRead: true }
  );
  await Conversation.findByIdAndUpdate(conversationId, {
    $set: { [`unreadCounts.${req.user.userId}`]: 0 }
  });

  res.status(200).json({
    success: true,
    data: messages,
    meta: { page, limit, total, pages: Math.ceil(total / limit) }
  });
}

export async function sendMessage(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const { conversationId } = req.params;
  if (!mongoose.isValidObjectId(conversationId)) throw validationError('Invalid conversation ID');

  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  if (!content || content.length > 4000) {
    throw validationError('Message content is required (max 4000 characters)');
  }

  const conversation = await Conversation.findById(conversationId);
  if (!conversation) throw notFound('Conversation not found');

  const participants = (conversation.participants ?? []).map((p: any) => String(p));
  if (!participants.includes(req.user.userId)) {
    throw forbidden('You are not a participant in this conversation');
  }

  const receiverId = participants.find((id: string) => id !== req.user?.userId) ?? req.user.userId;

  const message = await Message.create({
    conversationId,
    senderId: req.user.userId,
    receiverId,
    content,
    type: 'text',
    isRead: false,
    isDeleted: false
  });

  await Conversation.findByIdAndUpdate(conversationId, {
    lastMessage: content.slice(0, 120),
    lastActivity: new Date(),
    $inc: { [`unreadCounts.${receiverId}`]: 1 }
  });

  const populated = await Message.findById(message._id).populate('senderId', 'name avatar role').lean();

  const io = req.app.get('io');
  io?.of('/chat').to(conversationId).emit('message_received', populated);

  if (receiverId !== req.user.userId) {
    await createNotification(receiverId, 'message', {
      title: 'New message',
      body: content.slice(0, 120),
      data: { conversationId }
    }).catch(() => undefined);
  }

  res.status(201).json({ success: true, data: populated });
}

export async function searchMessageRecipients(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const q = String(req.query.q ?? '').trim();
  const filter: Record<string, unknown> = {
    _id: { $ne: req.user.userId },
    isActive: true
  };
  if (q) {
    filter.name = safeRegex(q, 80);
  }

  const users = await User.find(filter).select('name avatar role').sort({ name: 1 }).limit(20).lean();
  res.status(200).json({ success: true, data: users });
}
