/*
 * Purpose: Public challenge catalog Socket.io namespace (read-only broadcasts of published/updated/closed challenges).
 * Contains zero private user or submission data.
 */

import type { Server } from 'socket.io';

export interface PublicChallengeEvent {
  challengeId: string;
  slug?: string;
  title?: string;
  status?: string;
  category?: string;
  timestamp: string;
}

export function registerChallengesNamespace(io: Server): void {
  const ns = io.of('/challenges');
  ns.on('connection', (socket) => {
    socket.join('marketplace');
    socket.on('subscribe-marketplace', () => {
      void socket.join('marketplace');
    });
    socket.on('unsubscribe-marketplace', () => {
      void socket.leave('marketplace');
    });
  });
}

export function emitChallengeEvent(
  io: Server | undefined,
  event: 'challenge_published' | 'challenge_updated' | 'challenge_closed',
  challenge: { _id: unknown; slug?: string; title?: string; status?: string; category?: string }
): void {
  if (!io) return;
  const payload: PublicChallengeEvent = {
    challengeId: String(challenge._id),
    slug: challenge.slug,
    title: challenge.title,
    status: challenge.status,
    category: challenge.category,
    timestamp: new Date().toISOString()
  };
  io.of('/challenges').to('marketplace').emit(event, payload);
}
