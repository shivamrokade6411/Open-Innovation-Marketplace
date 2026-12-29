/*
 * Purpose: Notifications REST routes.
 */

import { Router } from 'express';
import { authenticateJWT } from '../middleware/auth.middleware';
import {
  deleteNotification,
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead
} from '../controllers/notification.controller';

export const notificationRouter = Router();

notificationRouter.use(authenticateJWT);
notificationRouter.get('/', getNotifications);
notificationRouter.patch('/read-all', markAllNotificationsRead);
notificationRouter.patch('/:id/read', markNotificationRead);
notificationRouter.delete('/:id', deleteNotification);
