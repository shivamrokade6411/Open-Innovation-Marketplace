/*
 * Purpose: Direct messaging & conversations REST routes.
 */

import { Router } from 'express';
import { authenticateJWT } from '../middleware/auth.middleware';
import {
  getConversationMessages,
  getConversations,
  searchMessageRecipients,
  sendMessage,
  startOrGetConversation
} from '../controllers/messages.controller';

export const messagesRouter = Router();

messagesRouter.use(authenticateJWT);
messagesRouter.get('/conversations', getConversations);
messagesRouter.post('/conversations', startOrGetConversation);
messagesRouter.get('/conversations/:conversationId/messages', getConversationMessages);
messagesRouter.post('/conversations/:conversationId/messages', sendMessage);
messagesRouter.get('/users', searchMessageRecipients);
