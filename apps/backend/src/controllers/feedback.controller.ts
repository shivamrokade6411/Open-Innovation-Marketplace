/*
 * Purpose: Expert mentor feedback controller with authorization and real-time broadcasts.
 */

import mongoose from 'mongoose';
import type { Response } from 'express';
import { Feedback } from '../models/Feedback.model';
import { Submission } from '../models/Submission.model';
import { Challenge } from '../models/Challenge.model';
import { Company } from '../models/Company.model';
import type { AuthRequest } from '../types/express';

async function canAccessSubmissionFeedback(submissionId: string, req: AuthRequest): Promise<{ allowed: boolean; isReviewer: boolean; submission?: any }> {
  if (!req.user || !mongoose.isValidObjectId(submissionId)) return { allowed: false, isReviewer: false };
  const submission = await Submission.findById(submissionId).select('userId challengeId').lean();
  if (!submission) return { allowed: false, isReviewer: false };
  if (req.user.role === 'admin') return { allowed: true, isReviewer: true, submission };
  if (String(submission.userId) === req.user.id) return { allowed: true, isReviewer: false, submission };
  if (req.user.role === 'company') {
    const challenge = await Challenge.findById(submission.challengeId).select('companyId').lean();
    const company = await Company.findOne({ userId: req.user.id }).select('_id').lean();
    if (challenge && company && String(challenge.companyId) === String(company._id)) {
      return { allowed: true, isReviewer: true, submission };
    }
  }
  return { allowed: false, isReviewer: false, submission };
}

export const getFeedback = async (req: AuthRequest, res: Response) => {
  try {
    const { submissionId } = req.params;
    const { parentOnly = false } = req.query;

    if (!mongoose.isValidObjectId(submissionId)) {
      return res.status(400).json({ success: false, message: 'Invalid submission ID' });
    }

    const access = await canAccessSubmissionFeedback(submissionId, req);
    if (!access.allowed) {
      return res.status(req.user ? 403 : 401).json({ success: false, message: req.user ? 'Forbidden' : 'Authentication required' });
    }

    const filter: Record<string, unknown> = { submissionId };
    if (parentOnly === 'true') filter.parentFeedbackId = null;

    const feedback = await Feedback.find(filter)
      .populate('mentorId', 'name avatar role')
      .populate({
        path: 'replies',
        populate: { path: 'mentorId', select: 'name avatar role' }
      })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ success: true, data: feedback, count: feedback.length });
  } catch (error) {
    console.error('[Feedback] Get error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch feedback' });
  }
};

export const createFeedback = async (req: AuthRequest, res: Response) => {
  try {
    const { submissionId } = req.params;
    if (!req.user?.id) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }
    if (!mongoose.isValidObjectId(submissionId)) {
      return res.status(400).json({ success: false, message: 'Invalid submission ID' });
    }

    const access = await canAccessSubmissionFeedback(submissionId, req);
    if (!access.submission) {
      return res.status(404).json({ success: false, message: 'Submission not found' });
    }
    if (!access.allowed) {
      return res.status(403).json({ success: false, message: 'You are not authorized to add feedback to this submission' });
    }

    const { strengths, improvements, nextSteps, rating, comments, parentFeedbackId } = req.body ?? {};
    const numRating = Number(rating);
    if (!Number.isFinite(numRating) || numRating < 1 || numRating > 5) {
      return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
    }
    if (!comments || typeof comments !== 'string' || !comments.trim()) {
      return res.status(400).json({ success: false, message: 'Comments are required' });
    }

    if (parentFeedbackId) {
      if (!mongoose.isValidObjectId(parentFeedbackId)) {
        return res.status(400).json({ success: false, message: 'Invalid parent feedback ID' });
      }
      const parent = await Feedback.findOne({ _id: parentFeedbackId, submissionId }).select('_id').lean();
      if (!parent) {
        return res.status(404).json({ success: false, message: 'Parent feedback not found for this submission' });
      }
    }

    const newFeedback = await Feedback.create({
      submissionId,
      mentorId: req.user.id,
      strengths: Array.isArray(strengths) ? strengths.filter((s) => typeof s === 'string').slice(0, 20) : [],
      improvements: Array.isArray(improvements) ? improvements.filter((s) => typeof s === 'string').slice(0, 20) : [],
      nextSteps: Array.isArray(nextSteps) ? nextSteps.filter((s) => typeof s === 'string').slice(0, 20) : [],
      rating: Math.round(numRating),
      comments: comments.trim().slice(0, 5000),
      parentFeedbackId: parentFeedbackId || null,
      isThreaded: Boolean(parentFeedbackId),
      visibility: 'private'
    });

    if (parentFeedbackId) {
      await Feedback.findByIdAndUpdate(parentFeedbackId, { $push: { replies: newFeedback._id } });
    }

    const populated = await Feedback.findById(newFeedback._id).populate('mentorId', 'name avatar role').lean();

    const io = req.app.get('io');
    io?.of('/feedback').to(`submission-${submissionId}`).emit('feedback-added', {
      feedback: populated,
      submissionId
    });

    return res.status(201).json({ success: true, data: populated, message: 'Feedback submitted successfully' });
  } catch (error) {
    console.error('[Feedback] Create error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create feedback' });
  }
};

export const updateFeedback = async (req: AuthRequest, res: Response) => {
  try {
    const { submissionId, feedbackId } = req.params;
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
    if (!mongoose.isValidObjectId(feedbackId) || !mongoose.isValidObjectId(submissionId)) {
      return res.status(400).json({ success: false, message: 'Invalid identifier' });
    }

    const feedback = await Feedback.findOne({ _id: feedbackId, submissionId });
    if (!feedback) return res.status(404).json({ success: false, message: 'Feedback not found' });
    if (feedback.mentorId.toString() !== userId && req.user?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    const { strengths, improvements, nextSteps, rating, comments, status } = req.body ?? {};
    const updates: Record<string, unknown> = {};
    if (Array.isArray(strengths)) updates.strengths = strengths.filter((s) => typeof s === 'string').slice(0, 20);
    if (Array.isArray(improvements)) updates.improvements = improvements.filter((s) => typeof s === 'string').slice(0, 20);
    if (Array.isArray(nextSteps)) updates.nextSteps = nextSteps.filter((s) => typeof s === 'string').slice(0, 20);
    if (rating !== undefined) {
      const num = Number(rating);
      if (!Number.isFinite(num) || num < 1 || num > 5) {
        return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
      }
      updates.rating = Math.round(num);
    }
    if (typeof comments === 'string' && comments.trim()) updates.comments = comments.trim().slice(0, 5000);
    if (status && ['draft', 'published', 'resolved'].includes(status)) updates.status = status;

    const updated = await Feedback.findByIdAndUpdate(feedbackId, updates, { new: true })
      .populate('mentorId', 'name avatar role')
      .lean();

    const io = req.app.get('io');
    io?.of('/feedback').to(`submission-${submissionId}`).emit('feedback-updated', { feedback: updated, submissionId });

    return res.json({ success: true, data: updated });
  } catch (error) {
    console.error('[Feedback] Update error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update feedback' });
  }
};

export const deleteFeedback = async (req: AuthRequest, res: Response) => {
  try {
    const { submissionId, feedbackId } = req.params;
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ success: false, message: 'Unauthorized' });
    if (!mongoose.isValidObjectId(feedbackId) || !mongoose.isValidObjectId(submissionId)) {
      return res.status(400).json({ success: false, message: 'Invalid identifier' });
    }

    const feedback = await Feedback.findOne({ _id: feedbackId, submissionId });
    if (!feedback) return res.status(404).json({ success: false, message: 'Feedback not found' });
    if (feedback.mentorId.toString() !== userId && req.user?.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    if (feedback.parentFeedbackId) {
      await Feedback.findByIdAndUpdate(feedback.parentFeedbackId, { $pull: { replies: feedbackId } });
    }
    // Clean up orphaned direct replies
    await Feedback.deleteMany({ parentFeedbackId: feedbackId });
    await Feedback.findByIdAndDelete(feedbackId);

    return res.json({ success: true, message: 'Feedback deleted' });
  } catch (error) {
    console.error('[Feedback] Delete error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete feedback' });
  }
};
