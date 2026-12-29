/*
 * Purpose: Authenticated Live Submissions Tracker Socket.io namespace.
 */

import mongoose from 'mongoose';
import type { Server } from 'socket.io';
import { Submission } from '../models/Submission.model';
import { Challenge } from '../models/Challenge.model';
import { Company } from '../models/Company.model';
import { authenticateSocket } from './socketAuth';

export function registerSubmissionsNamespace(io: Server): void {
  const submissionsNs = io.of('/submissions');
  submissionsNs.use(authenticateSocket);

  submissionsNs.on('connection', (socket) => {
    const userId = String(socket.data.userId ?? '');
    const role = String(socket.data.user?.role ?? '');

    socket.on('subscribe-challenge', async (challengeId: string) => {
      try {
        if (!mongoose.isValidObjectId(challengeId)) return;
        await socket.join(`challenge:${challengeId}`);

        const counts = await Submission.aggregate([
          { $match: { challengeId: new mongoose.Types.ObjectId(challengeId) } },
          { $group: { _id: '$status', count: { $sum: 1 } } }
        ]);
        const byStatus: Record<string, number> = {};
        for (const row of counts) byStatus[String(row._id)] = row.count;
        socket.emit('live-count-update', {
          challengeId,
          counts: {
            draft: byStatus.submitted ?? 0,
            inReview: byStatus.underReview ?? 0,
            prototypeTest: byStatus.shortlisted ?? 0,
            accepted: byStatus.winner ?? 0,
            rejected: byStatus.rejected ?? 0
          },
          timestamp: new Date()
        });
      } catch {
        // Ignore
      }
    });

    socket.on('unsubscribe-challenge', (challengeId: string) => {
      void socket.leave(`challenge:${challengeId}`);
    });

    socket.on('request-submissions-page', async (data: { challengeId: string; page?: number; limit?: number; status?: string[] }) => {
      try {
        const challengeId = data?.challengeId;
        if (!mongoose.isValidObjectId(challengeId)) return;

        // Only challenge owner or admin may receive full submission pages via socket
        let isAuthorized = role === 'admin';
        if (!isAuthorized && role === 'company') {
          const challenge = await Challenge.findById(challengeId).select('companyId').lean();
          const company = await Company.findOne({ userId }).select('_id').lean();
          isAuthorized = Boolean(challenge && company && String(challenge.companyId) === String(company._id));
        }
        if (!isAuthorized) {
          socket.emit('error_event', { message: 'Forbidden' });
          return;
        }

        const page = Math.max(1, Number(data.page ?? 1));
        const limit = Math.min(50, Math.max(1, Number(data.limit ?? 10)));
        const query: Record<string, unknown> = { challengeId };
        if (Array.isArray(data.status) && data.status.length > 0) {
          query.status = { $in: data.status };
        }

        const [submissions, total] = await Promise.all([
          Submission.find(query)
            .select('_id title status userId updatedAt score aiScore githubUrl solutionUrl')
            .skip((page - 1) * limit)
            .limit(limit)
            .sort({ updatedAt: -1 })
            .populate('userId', 'name avatar')
            .lean(),
          Submission.countDocuments(query)
        ]);

        socket.emit('submissions-page-update', {
          challengeId,
          submissions,
          pagination: { page, limit, total, pages: Math.ceil(total / limit) }
        });
      } catch {
        socket.emit('error_event', { message: 'Failed to load submissions' });
      }
    });
  });
}

export function emitSubmissionUpdate(io: Server, challengeId: string, submission: unknown): void {
  io.of('/submissions').to(`challenge:${challengeId}`).emit('submission_updated', {
    challengeId,
    submission,
    timestamp: new Date()
  });
}

export function emitLiveCountUpdate(io: Server, challengeId: string, counts: Record<string, number>): void {
  io.of('/submissions').to(`challenge:${challengeId}`).emit('live-count-update', {
    challengeId,
    counts,
    timestamp: new Date()
  });
}
