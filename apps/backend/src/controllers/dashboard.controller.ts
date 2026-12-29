/*
 * Purpose: Participant and Company Dashboard metrics controller (no N+1 queries, real MongoDB data).
 */

import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { Challenge } from '../models/Challenge.model';
import { Submission } from '../models/Submission.model';
import { Company } from '../models/Company.model';
import { User } from '../models/User.model';
import { SavedChallenge } from '../models/SavedChallenge.model';
import { Notification } from '../models/Notification.model';
import { AppError, forbidden, notFound, unauthorized, validationError } from '../middleware/errorHandler.middleware';

export async function getParticipantDashboard(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');

  const userId = req.user.userId;
  const user = await User.findById(userId).select('name email avatar role innovationScore isVerified').lean();
  if (!user) throw notFound('User not found');

  const [submissions, saved, notifications, usersCountAhead, availableChallengesCount] = await Promise.all([
    Submission.find({ userId })
      .populate('challengeId', 'title slug deadline prizes status category')
      .sort({ updatedAt: -1 })
      .lean(),
    SavedChallenge.find({ userId })
      .populate({
        path: 'challengeId',
        populate: { path: 'companyId', select: 'companyName logo slug' }
      })
      .lean(),
    Notification.find({ userId }).sort({ createdAt: -1 }).limit(8).lean(),
    User.countDocuments({ role: 'innovator', innovationScore: { $gt: user.innovationScore || 0 } }),
    Challenge.countDocuments({ status: 'active', deadline: { $gt: new Date() } })
  ]);

  const savedChallenges = saved.map((s) => s.challengeId).filter(Boolean);
  const activeChallengeIds = submissions.map((s) => (s.challengeId as any)?._id || s.challengeId).filter(Boolean);
  const savedChallengeIds = savedChallenges.map((c: any) => c._id).filter(Boolean);
  const deadlineChallengeIds = Array.from(new Set([...activeChallengeIds, ...savedChallengeIds].map(String)));
  const submittedChallengeIds = submissions.map((s) => String((s.challengeId as any)?._id || s.challengeId));

  const [upcomingDeadlines, recommendedChallenges] = await Promise.all([
    Challenge.find({ _id: { $in: deadlineChallengeIds }, deadline: { $gt: new Date() } })
      .sort({ deadline: 1 })
      .limit(5)
      .lean(),
    Challenge.find({
      _id: { $nin: submittedChallengeIds },
      status: 'active',
      deadline: { $gt: new Date() }
    })
      .populate('companyId', 'companyName logo slug')
      .sort({ views: -1 })
      .limit(3)
      .lean()
  ]);

  const pendingSubmissions = submissions.filter((s) => s.status === 'submitted' || s.status === 'underReview').length;
  const acceptedSubmissions = submissions.filter((s) => s.status === 'winner').length;
  const shortlistedSubmissions = submissions.filter((s) => s.status === 'shortlisted').length;
  const rejectedSubmissions = submissions.filter((s) => s.status === 'rejected').length;

  const achievements = [];
  if (submissions.length > 0) {
    achievements.push({ id: 'first_step', title: 'Innovator', description: 'Submitted your first solution', icon: 'zap' });
  }
  if (shortlistedSubmissions > 0) {
    achievements.push({ id: 'shortlisted', title: 'Shortlisted', description: 'Had a solution shortlisted by a company', icon: 'star' });
  }
  if ((user.innovationScore ?? 0) >= 100) {
    achievements.push({ id: 'century', title: 'Centurion', description: 'Reached 100+ innovation score', icon: 'award' });
  }
  if (acceptedSubmissions > 0) {
    achievements.push({ id: 'first_win', title: 'Champion', description: 'Won a challenge', icon: 'trophy' });
  }

  const recentActivity = notifications.map((n) => ({
    id: String(n._id),
    type: n.type,
    title: n.title,
    description: n.body,
    isRead: n.isRead,
    timestamp: n.createdAt
  }));

  res.status(200).json({
    success: true,
    message: 'Dashboard stats loaded',
    data: {
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        avatar: user.avatar,
        innovationScore: user.innovationScore || 0,
        rank: usersCountAhead + 1
      },
      metrics: {
        totalSubmissions: submissions.length,
        pendingSubmissions,
        shortlistedSubmissions,
        acceptedSubmissions,
        rejectedSubmissions,
        availableChallenges: availableChallengesCount
      },
      submissions,
      savedChallenges,
      upcomingDeadlines,
      recommendedChallenges,
      notifications,
      achievements,
      recentActivity
    }
  });
}

export async function getCompanyDashboard(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'company') {
    throw forbidden('Only companies can access the company dashboard');
  }

  const company = await Company.findOne({ userId: req.user.userId }).lean();
  if (!company) {
    throw new AppError('Company profile not found', 404, 'COMPANY_NOT_FOUND');
  }

  const challenges = await Challenge.find({ companyId: company._id }).sort({ createdAt: -1 }).lean();
  const challengeIds = challenges.map((c) => c._id);

  // Single aggregation eliminates N+1 submission count queries
  const [subCountsByChallenge, subStatusCounts] = await Promise.all([
    Submission.aggregate([
      { $match: { challengeId: { $in: challengeIds } } },
      { $group: { _id: '$challengeId', count: { $sum: 1 } } }
    ]),
    Submission.aggregate([
      { $match: { challengeId: { $in: challengeIds } } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ])
  ]);

  const countMap = new Map(subCountsByChallenge.map((r: any) => [String(r._id), r.count]));
  const statusMap: Record<string, number> = {};
  let totalSubmissions = 0;
  for (const row of subStatusCounts) {
    statusMap[String(row._id)] = row.count;
    totalSubmissions += row.count;
  }

  const totalViews = challenges.reduce((sum, c) => sum + (c.views || 0), 0);
  const conversionRate = totalViews > 0 ? Number(((totalSubmissions / totalViews) * 100).toFixed(2)) : 0;

  const recentChallenges = challenges.map((c) => ({
    _id: c._id,
    slug: (c as any).slug,
    title: c.title,
    status: c.status,
    submissions: countMap.get(String(c._id)) ?? 0,
    views: c.views || 0,
    deadline: c.deadline
  }));

  res.status(200).json({
    success: true,
    message: 'Company stats loaded',
    data: {
      company: {
        _id: String(company._id),
        companyName: company.companyName,
        slug: company.slug,
        verificationStatus: company.verificationStatus
      },
      metrics: {
        totalChallenges: challenges.length,
        activeChallenges: challenges.filter((c) => c.status === 'active').length,
        totalSubmissions,
        pendingReviews: (statusMap.submitted ?? 0) + (statusMap.underReview ?? 0),
        shortlistedSubmissions: statusMap.shortlisted ?? 0,
        winners: statusMap.winner ?? 0,
        totalViews,
        conversionRate
      },
      recentChallenges
    }
  });
}

export async function toggleSaveChallenge(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');

  const { challengeId } = req.params;
  if (!mongoose.isValidObjectId(challengeId)) {
    throw validationError('Invalid challenge ID');
  }
  const userId = req.user.userId;

  const existing = await SavedChallenge.findOne({ userId, challengeId });
  if (existing) {
    await SavedChallenge.findByIdAndDelete(existing._id);
    res.status(200).json({ success: true, message: 'Challenge removed from saved list', saved: false, data: { saved: false } });
  } else {
    const challenge = await Challenge.findById(challengeId).select('_id').lean();
    if (!challenge) throw notFound('Challenge not found');
    const saved = await SavedChallenge.create({ userId, challengeId });
    res.status(201).json({ success: true, message: 'Challenge saved to dashboard', saved: true, data: { saved: true, record: saved } });
  }
}

export async function getSavedChallengeStatus(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const { challengeId } = req.params;
  if (!mongoose.isValidObjectId(challengeId)) {
    throw validationError('Invalid challenge ID');
  }
  const existing = await SavedChallenge.findOne({ userId: req.user.userId, challengeId }).select('_id').lean();
  res.status(200).json({ success: true, data: { saved: Boolean(existing) } });
}
