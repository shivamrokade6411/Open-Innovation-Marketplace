/*
 * Purpose: Real-time notifications REST controller (backed by MongoDB).
 */

import mongoose from 'mongoose';
import type { Request, Response } from 'express';
import { Notification } from '../models/Notification.model';
import { notFound, unauthorized, validationError } from '../middleware/errorHandler.middleware';
import { parsePagination } from '../utils/security.utils';

export async function getNotifications(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const { page, limit, skip } = parsePagination(req.query.page, req.query.limit, 20, 100);
  const filter: Record<string, unknown> = { userId: req.user.userId };
  if (req.query.unreadOnly === 'true') filter.isRead = false;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ userId: req.user.userId, isRead: false })
  ]);

  res.status(200).json({
    success: true,
    data: notifications,
    meta: { page, limit, total, pages: Math.ceil(total / limit), unreadCount }
  });
}

export async function markNotificationRead(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw validationError('Invalid notification ID');

  const notification = await Notification.findOneAndUpdate(
    { _id: id, userId: req.user.userId },
    { isRead: true },
    { new: true }
  ).lean();

  if (!notification) throw notFound('Notification not found');
  const unreadCount = await Notification.countDocuments({ userId: req.user.userId, isRead: false });

  res.status(200).json({ success: true, data: notification, meta: { unreadCount } });
}

export async function markAllNotificationsRead(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  await Notification.updateMany({ userId: req.user.userId, isRead: false }, { isRead: true });
  res.status(200).json({ success: true, message: 'All notifications marked as read', data: { unreadCount: 0 } });
}

export async function deleteNotification(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw validationError('Invalid notification ID');

  const deleted = await Notification.findOneAndDelete({ _id: id, userId: req.user.userId });
  if (!deleted) throw notFound('Notification not found');
  const unreadCount = await Notification.countDocuments({ userId: req.user.userId, isRead: false });

  res.status(200).json({ success: true, message: 'Notification deleted', data: null, meta: { unreadCount } });
}
