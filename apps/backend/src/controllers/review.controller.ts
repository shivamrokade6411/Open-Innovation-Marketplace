/*
 * Purpose: Submission review, status audit trail, and sustainability evaluation controller.
 */

import mongoose from 'mongoose';
import type { Request, Response } from 'express';
import { Submission } from '../models/Submission.model';
import { SubmissionReview } from '../models/SubmissionReview.model';
import { SubmissionAuditLog } from '../models/SubmissionAuditLog.model';
import { SustainabilityEvaluation } from '../models/SustainabilityEvaluation.model';
import { Challenge } from '../models/Challenge.model';
import { Company } from '../models/Company.model';
import { InnovatorProfile } from '../models/InnovatorProfile.model';
import { User } from '../models/User.model';
import { createNotification } from '../services/notification.service';
import { AppError, forbidden, notFound, unauthorized, validationError } from '../middleware/errorHandler.middleware';
import { sustainabilityScore } from '../lib/ai/sustainabilityScore';
import { isOpenAIConfigured } from '../config/openai';

async function assertSubmissionAccess(submissionId: string, req: Request, mode: 'read' | 'review') {
  if (!req.user) throw unauthorized('Authentication required');
  if (!mongoose.isValidObjectId(submissionId)) throw validationError('Invalid submission ID');

  const submission = await Submission.findById(submissionId);
  if (!submission) throw notFound('Submission not found');

  if (req.user.role === 'admin') return submission;

  const challenge = await Challenge.findById(submission.challengeId).select('companyId').lean();
  const company = req.user.role === 'company' ? await Company.findOne({ userId: req.user.userId }).select('_id').lean() : null;
  const isChallengeOwner = Boolean(challenge && company && String(challenge.companyId) === String(company._id));

  if (mode === 'review') {
    if (!isChallengeOwner) {
      throw forbidden('You can only review submissions belonging to your own challenges');
    }
    return submission;
  }

  const isSubmitter = String(submission.userId) === req.user.userId;
  if (!isSubmitter && !isChallengeOwner) {
    throw forbidden('You do not have permission to access this submission');
  }
  return submission;
}

function isValidScore(val: unknown): val is number {
  const num = Number(val);
  return Number.isFinite(num) && num >= 0 && num <= 100;
}

export async function submitReview(req: Request, res: Response): Promise<void> {
  const { submissionId } = req.params;
  await assertSubmissionAccess(submissionId, req, 'review');

  const { scoreInnovation, scoreTechnical, scoreImpact, scoreFeasibility, scorePresentation, comments } = req.body ?? {};
  const scores = [scoreInnovation, scoreTechnical, scoreImpact, scoreFeasibility, scorePresentation];
  if (scores.some((s) => s === undefined || !isValidScore(s))) {
    throw validationError('All rubric scores are required and must be numbers between 0 and 100');
  }

  const weightedScore =
    Number(scoreInnovation) * 0.25 +
    Number(scoreTechnical) * 0.25 +
    Number(scoreImpact) * 0.25 +
    Number(scoreFeasibility) * 0.15 +
    Number(scorePresentation) * 0.1;

  const review = await SubmissionReview.findOneAndUpdate(
    { submissionId, judgeId: req.user!.userId },
    {
      scoreInnovation: Number(scoreInnovation),
      scoreTechnical: Number(scoreTechnical),
      scoreImpact: Number(scoreImpact),
      scoreFeasibility: Number(scoreFeasibility),
      scorePresentation: Number(scorePresentation),
      weightedScore: Math.round(weightedScore * 10) / 10,
      comments: typeof comments === 'string' ? comments.trim().slice(0, 5000) : ''
    },
    { new: true, upsert: true }
  );

  const agg = await SubmissionReview.aggregate([
    { $match: { submissionId: new mongoose.Types.ObjectId(submissionId) } },
    { $group: { _id: '$submissionId', avgScore: { $avg: '$weightedScore' } } }
  ]);
  const avgScore = agg[0]?.avgScore ?? weightedScore;
  await Submission.findByIdAndUpdate(submissionId, { score: Math.round(avgScore * 10) / 10 });

  res.status(200).json({ success: true, message: 'Submission evaluated successfully', data: review });
}

export async function updateSubmissionStatus(req: Request, res: Response): Promise<void> {
  const { submissionId } = req.params;
  const submission = await assertSubmissionAccess(submissionId, req, 'review');

  const { action, notes } = req.body ?? {};
  const validActions = ['submitted', 'underReview', 'shortlisted', 'rejected', 'finalist', 'winner', 'runner_up'];
  if (!validActions.includes(action)) {
    throw validationError(`Invalid status action. Allowed: ${validActions.join(', ')}`);
  }

  const prevStatus = submission.status;
  let mappedStatus = submission.status;
  if (action === 'submitted') mappedStatus = 'submitted';
  if (action === 'underReview') mappedStatus = 'underReview';
  if (action === 'shortlisted' || action === 'finalist' || action === 'runner_up') mappedStatus = 'shortlisted';
  if (action === 'winner') mappedStatus = 'winner';
  if (action === 'rejected') mappedStatus = 'rejected';

  submission.status = mappedStatus as any;
  if (typeof notes === 'string' && notes.trim()) {
    submission.reviewNotes = notes.trim().slice(0, 5000);
  }
  await submission.save();

  if (mappedStatus === 'winner' && prevStatus !== 'winner') {
    await Promise.all([
      InnovatorProfile.findOneAndUpdate({ userId: submission.userId }, { $inc: { totalWins: 1 } }, { upsert: true }),
      User.findByIdAndUpdate(submission.userId, { $inc: { innovationScore: 100 } })
    ]);
  }

  const auditLog = await SubmissionAuditLog.create({
    submissionId,
    userId: req.user!.userId,
    action,
    notes: typeof notes === 'string' && notes.trim() ? notes.trim().slice(0, 2000) : `Status updated to ${action}.`
  });

  await createNotification(String(submission.userId), 'submission', {
    title: `Submission status: ${action}`,
    body: `Your project "${submission.title}" has been updated to ${action}.`
  }).catch(() => undefined);

  const io = req.app.get('io');
  io?.of('/submissions').to(`challenge:${submission.challengeId}`).emit('submission_updated', {
    submissionId: String(submission._id),
    status: submission.status
  });

  res.status(200).json({ success: true, message: 'Status updated successfully', data: { submission, auditLog } });
}

export async function getReviewsForSubmission(req: Request, res: Response): Promise<void> {
  const { submissionId } = req.params;
  await assertSubmissionAccess(submissionId, req, 'read');

  const reviews = await SubmissionReview.find({ submissionId })
    .populate('judgeId', 'name avatar')
    .sort({ updatedAt: -1 })
    .lean();

  res.status(200).json({ success: true, message: 'Reviews loaded', data: reviews });
}

export async function getAuditTrailForSubmission(req: Request, res: Response): Promise<void> {
  const { submissionId } = req.params;
  await assertSubmissionAccess(submissionId, req, 'read');

  const auditLogs = await SubmissionAuditLog.find({ submissionId })
    .populate('userId', 'name avatar')
    .sort({ createdAt: -1 })
    .lean();

  res.status(200).json({ success: true, message: 'Audit trail loaded', data: auditLogs });
}

export async function evaluateSustainability(req: Request, res: Response): Promise<void> {
  const { submissionId } = req.params;
  await assertSubmissionAccess(submissionId, req, 'read');

  if (!isOpenAIConfigured()) {
    throw new AppError(
      'AI sustainability evaluation is unavailable because OPENAI_API_KEY is not configured on the server.',
      503,
      'AI_NOT_CONFIGURED'
    );
  }

  const { projectDescription, technology, environmentalImpact, expectedUsers, resourceConsumption } = req.body ?? {};
  if (!projectDescription || !technology || !environmentalImpact || !expectedUsers || !resourceConsumption) {
    throw validationError('All sustainability parameters are required');
  }

  const aiResult = await sustainabilityScore(
    String(projectDescription).slice(0, 4000),
    String(technology).slice(0, 1000),
    String(environmentalImpact).slice(0, 2000),
    String(expectedUsers).slice(0, 500),
    String(resourceConsumption).slice(0, 1000)
  );

  const evaluation = await SustainabilityEvaluation.create({
    submissionId,
    projectDescription: String(projectDescription).slice(0, 4000),
    technology: String(technology).slice(0, 1000),
    environmentalImpact: String(environmentalImpact).slice(0, 2000),
    expectedUsers: String(expectedUsers).slice(0, 500),
    resourceConsumption: String(resourceConsumption).slice(0, 1000),
    ...aiResult
  });

  res.status(200).json({ success: true, data: evaluation });
}

export async function getSustainability(req: Request, res: Response): Promise<void> {
  const { submissionId } = req.params;
  await assertSubmissionAccess(submissionId, req, 'read');

  const evaluation = await SustainabilityEvaluation.findOne({ submissionId }).sort({ createdAt: -1 }).lean();
  res.status(200).json({ success: true, data: evaluation, meta: { aiConfigured: isOpenAIConfigured() } });
}
