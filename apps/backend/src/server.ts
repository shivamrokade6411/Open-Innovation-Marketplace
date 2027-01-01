/*
 * Purpose: HTTP server and Socket.io bootstrap.
 */

import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { app, getAllowedOrigins } from './app';
import { connectDatabase } from './config/database';
import { connectRedis, getRedisClient, isRedisAvailable } from './config/redis';
import { aiProcessingQueue } from './jobs/aiProcessingQueue';
import { registerChatNamespace } from './sockets/chat.socket';
import { registerNotificationNamespace } from './sockets/notification.socket';
import { registerSubmissionsNamespace } from './sockets/submissions.socket';
import { registerFeedbackNamespace } from './sockets/feedback.socket';
import { registerChallengesNamespace } from './sockets/challenges.socket';

const port = Number(process.env.PORT ?? 5000);
const server = http.createServer(app);
const io = new SocketIOServer(server, {
  cors: {
    origin(origin, callback) {
      const allowed = getAllowedOrigins();
      if (!origin || allowed.includes(origin.replace(/\/+$/, ''))) {
        return callback(null, true);
      }
      return callback(new Error(`Socket origin ${origin} not allowed by CORS`));
    },
    credentials: true
  }
});

// Expose Socket.IO instance to Express controllers (req.app.get('io'))
app.set('io', io);

registerChatNamespace(io);
registerNotificationNamespace(io);
registerSubmissionsNamespace(io);
registerFeedbackNamespace(io);
registerChallengesNamespace(io);

async function start(): Promise<void> {
  await connectDatabase();
  await connectRedis();
  server.listen(port, '0.0.0.0', () => {
    console.log(`Backend listening on port ${port}`);
  });
}

async function shutdown(): Promise<void> {
  await aiProcessingQueue.close().catch(() => undefined);
  if (isRedisAvailable()) {
    await getRedisClient().quit().catch(() => undefined);
  }
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => void shutdown());
process.on('SIGTERM', () => void shutdown());

void start();
