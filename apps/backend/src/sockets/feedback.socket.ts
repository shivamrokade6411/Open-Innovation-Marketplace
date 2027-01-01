/*
 * Purpose: Authenticated real-time Feedback Socket.io namespace with room authorization.
 */

import mongoose from 'mongoose';
import type { Server } from 'socket.io';
import { Submission } from '../models/Submission.model';
import { Challenge } from '../models/Challenge.model';
import { Company } from '../models/Company.model';
import { authenticateSocket } from './socketAuth';

export function registerFeedbackNamespace(io: Server): void {
  const feedbackNs = io.of('/feedback');
  feedbackNs.use(authenticateSocket);

  feedbackNs.on('connection', (socket) => {
    const userId = String(socket.data.userId ?? '');
    const role = String(socket.data.user?.role ?? '');

    socket.on('subscribe-submission', async (submissionId: string) => {
      try {
        if (!mongoose.isValidObjectId(submissionId)) return;
        const submission = await Submission.findById(submissionId).select('userId challengeId').lean();
        if (!submission) return;

        let allowed = role === 'admin' || String(submission.userId) === userId;
        if (!allowed) {
          const challenge = (await Challenge.findById(submission.challengeId)
            .select('companyId assignedReviewers')
            .lean()) as any;
          if (
            Array.isArray(challenge?.assignedReviewers) &&
            challenge.assignedReviewers.some((id: any) => String(id) === userId)
          ) {
            allowed = true;
          } else if (role === 'company') {
            const company = await Company.findOne({ userId }).select('_id').lean();
            allowed = Boolean(challenge && company && String(challenge.companyId) === String(company._id));
          }
        }
        if (allowed) {
          await socket.join(`submission-${submissionId}`);
        } else {
          socket.emit('error_event', { message: 'Forbidden: cannot subscribe to this submission' });
        }
      } catch {
        socket.emit('error_event', { message: 'Subscription failed' });
      }
    });

    socket.on('unsubscribe-submission', (submissionId: string) => {
      void socket.leave(`submission-${submissionId}`);
    });
  });
}

export function emitFeedbackAdded(io: Server, submissionId: string, feedback: unknown): void {
  io.of('/feedback').to(`submission-${submissionId}`).emit('feedback-added', { feedback, submissionId });
}

export function emitFeedbackUpdated(io: Server, submissionId: string, feedback: unknown): void {
  io.of('/feedback').to(`submission-${submissionId}`).emit('feedback-updated', { feedback, submissionId });
}
