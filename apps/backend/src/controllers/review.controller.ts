/*
 * Purpose: Submission review, Phase 1 rubric (20/25/20/15/20), evaluation history,
 * assigned reviewer authorization, and status audit trail controller.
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

/**
 * Calculate the official Phase 1 weighted score (0-100).
 * Weights: Problem Understanding 20%, Technical Implementation 25%,
 * Innovation 20%, Usability & Testing 15%, Documentation & Demo 20%.
 */
export function calculateRubricScore(scores: {
  problemUnderstanding: number;
  technical: number;
  innovation: number;
  usabilityTesting: number;
  documentationDemo: number;
}): number {
  const raw =
    scores.problemUnderstanding * 0.2 +
    scores.technical * 0.25 +
    scores.innovation * 0.2 +
    scores.usabilityTesting * 0.15 +
    scores.documentationDemo * 0.2;
  return Math.round(raw * 10) / 10;
}

async function assertSubmissionAccess(submissionId: string, req: Request, mode: 'read' | 'review' | 'award') {
  if (!req.user) throw unauthorized('Authentication required');
  if (!mongoose.isValidObjectId(submissionId)) throw validationError('Invalid submission ID');

  const submission = await Submission.findById(submissionId);
  if (!submission) throw notFound('Submission not found');

  if (req.user.role === 'admin') return submission;

  const challenge = await Challenge.findById(submission.challengeId).select('companyId assignedReviewers').lean() as any;
  const company = req.user.role === 'company' ? await Company.findOne({ userId: req.user.userId }).select('_id').lean() : null;
  const isChallengeOwner = Boolean(challenge && company && String(challenge.companyId) === String(company._id));
  const isAssignedReviewer = Boolean(
    Array.isArray(challenge?.assignedReviewers) &&
      challenge.assignedReviewers.some((id: any) => String(id) === req.user?.userId)
  );

  if (mode === 'award') {
    if (!isChallengeOwner) {
      throw forbidden('Only the challenge organizer or an admin can select winners or runner-ups');
    }
    return submission;
  }

  if (mode === 'review') {
    if (!isChallengeOwner && !isAssignedReviewer) {
      throw forbidden('Only the challenge organizer, an assigned reviewer, or an admin can evaluate this submission');
    }
    return submission;
  }

  const isSubmitter = String(submission.userId) === req.user.userId;
  if (!isSubmitter && !isChallengeOwner && !isAssignedReviewer) {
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
  const submission = await assertSubmissionAccess(submissionId, req, 'review');

  const body = req.body ?? {};
  // Support Phase 1 rubric keys (and fallback aliases for older clients)
  const scoreProblemUnderstanding = body.scoreProblemUnderstanding ?? body.scoreImpact;
  const scoreTechnical = body.scoreTechnical;
  const scoreInnovation = body.scoreInnovation;
  const scoreUsabilityTesting = body.scoreUsabilityTesting ?? body.scoreFeasibility;
  const scoreDocumentationDemo = body.scoreDocumentationDemo ?? body.scorePresentation;
  const comments = typeof body.comments === 'string' ? body.comments.trim().slice(0, 5000) : '';

  const scores = [
    scoreProblemUnderstanding,
    scoreTechnical,
    scoreInnovation,
    scoreUsabilityTesting,
    scoreDocumentationDemo
  ];
  if (scores.some((s) => s === undefined || !isValidScore(s))) {
    throw validationError('All 5 rubric scores are required and must be numbers between 0 and 100');
  }

  const weightedScore = calculateRubricScore({
    problemUnderstanding: Number(scoreProblemUnderstanding),
    technical: Number(scoreTechnical),
    innovation: Number(scoreInnovation),
    usabilityTesting: Number(scoreUsabilityTesting),
    documentationDemo: Number(scoreDocumentationDemo)
  });

  // Preserve immutable evaluation history when re-evaluating
  let review = await SubmissionReview.findOne({ submissionId, judgeId: req.user!.userId });
  if (review) {
    review.history = [
      ...(Array.isArray(review.history) ? review.history : []),
      {
        scoreProblemUnderstanding: review.scoreProblemUnderstanding ?? review.scoreImpact ?? 0,
        scoreTechnical: review.scoreTechnical,
        scoreInnovation: review.scoreInnovation,
        scoreUsabilityTesting: review.scoreUsabilityTesting ?? review.scoreFeasibility ?? 0,
        scoreDocumentationDemo: review.scoreDocumentationDemo ?? review.scorePresentation ?? 0,
        weightedScore: review.weightedScore,
        comments: review.comments ?? '',
        evaluatedAt: review.updatedAt ?? new Date()
      }
    ];
    review.scoreProblemUnderstanding = Number(scoreProblemUnderstanding);
    review.scoreTechnical = Number(scoreTechnical);
    review.scoreInnovation = Number(scoreInnovation);
    review.scoreUsabilityTesting = Number(scoreUsabilityTesting);
    review.scoreDocumentationDemo = Number(scoreDocumentationDemo);
    review.weightedScore = weightedScore;
    review.comments = comments;
    await review.save();
  } else {
    review = await SubmissionReview.create({
      submissionId,
      judgeId: req.user!.userId,
      scoreProblemUnderstanding: Number(scoreProblemUnderstanding),
      scoreTechnical: Number(scoreTechnical),
      scoreInnovation: Number(scoreInnovation),
      scoreUsabilityTesting: Number(scoreUsabilityTesting),
      scoreDocumentationDemo: Number(scoreDocumentationDemo),
      weightedScore,
      comments,
      history: []
    });
  }

  const agg = await SubmissionReview.aggregate([
    { $match: { submissionId: new mongoose.Types.ObjectId(submissionId) } },
    { $group: { _id: '$submissionId', avgScore: { $avg: '$weightedScore' } } }
  ]);
  const avgScore = Math.round((agg[0]?.avgScore ?? weightedScore) * 10) / 10;

  await Promise.all([
    Submission.findByIdAndUpdate(submissionId, {
      score: avgScore,
      ...(submission.status === 'submitted' ? { status: 'underReview' } : {})
    }),
    SubmissionAuditLog.create({
      submissionId,
      userId: req.user!.userId,
      action: 'evaluated',
      notes: `Rubric score ${weightedScore}/100 saved${comments ? `: ${comments.slice(0, 200)}` : ''}`
    })
  ]);

  await createNotification(String(submission.userId), 'submission', {
    title: 'Submission evaluated',
    body: `Your submission "${submission.title}" received a reviewer evaluation (${weightedScore}/100).`,
    data: { submissionId: String(submission._id) }
  }).catch(() => undefined);

  const io = req.app.get('io');
  io?.of('/submissions').to(`challenge:${submission.challengeId}:authorized`).emit('submission_evaluated', {
    submissionId: String(submission._id),
    score: avgScore,
    weightedScore,
    timestamp: new Date().toISOString()
  });
  io?.of('/feedback').to(`submission-${submissionId}`).emit('feedback-updated', {
    submissionId: String(submission._id),
    score: avgScore,
    review
  });

  res.status(200).json({ success: true, message: 'Submission evaluated successfully', data: review });
}

export async function updateSubmissionStatus(req: Request, res: Response): Promise<void> {
  const { submissionId } = req.params;
  const { action, notes } = req.body ?? {};
  const validActions = ['submitted', 'underReview', 'shortlisted', 'rejected', 'finalist', 'winner', 'runner_up'];
  if (!validActions.includes(action)) {
    throw validationError(`Invalid status action. Allowed: ${validActions.join(', ')}`);
  }

  // Only the challenge organizer or admin may crown winners / runner-ups
  const isAwardAction = action === 'winner' || action === 'runner_up';
  const submission = await assertSubmissionAccess(submissionId, req, isAwardAction ? 'award' : 'review');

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
  io?.of('/submissions').to(`challenge:${submission.challengeId}:authorized`).emit('submission_updated', {
    submissionId: String(submission._id),
    status: submission.status
  });

  res.status(200).json({ success: true, message: 'Status updated successfully', data: { submission, auditLog } });
}

export async function getReviewsForSubmission(req: Request, res: Response): Promise<void> {
  const { submissionId } = req.params;
  await assertSubmissionAccess(submissionId, req, 'read');

  const reviews = await SubmissionReview.find({ submissionId })
    .populate('judgeId', 'name avatar role')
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
