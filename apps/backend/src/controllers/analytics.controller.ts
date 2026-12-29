/*
 * Purpose: Analytics aggregation controller using real MongoDB aggregation queries.
 */

import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { User } from '../models/User.model';
import { Company } from '../models/Company.model';
import { Challenge } from '../models/Challenge.model';
import { Submission } from '../models/Submission.model';
import { InnovatorProfile } from '../models/InnovatorProfile.model';
import { Certificate } from '../models/Certificate.model';
import { AppError, unauthorized } from '../middleware/errorHandler.middleware';
import { parsePagination } from '../utils/security.utils';

/**
 * Get public platform statistics (non-sensitive aggregate counts only — no revenue).
 */
export async function getPlatformStats(_req: Request, res: Response): Promise<void> {
  const [users, companies, challenges, activeChallenges, submissions] = await Promise.all([
    User.countDocuments({ isActive: true }),
    Company.countDocuments({ verificationStatus: 'verified' }),
    Challenge.countDocuments({ status: { $in: ['active', 'review', 'completed'] } }),
    Challenge.countDocuments({ status: 'active' }),
    Submission.countDocuments()
  ]);

  res.status(200).json({
    success: true,
    message: 'Platform stats loaded',
    data: {
      totalUsers: users,
      totalCompanies: companies,
      totalChallenges: challenges,
      activeChallenges,
      totalSubmissions: submissions
    }
  });
}

/**
 * Get company dashboard statistics scoped strictly to the authenticated company.
 */
export async function getCompanyDashboardStats(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const company = await Company.findOne({ userId: req.user.userId }).lean();
  if (!company) {
    throw new AppError('Company profile not found', 404, 'COMPANY_NOT_FOUND');
  }

  const challenges = await Challenge.find({ companyId: company._id }).select('_id status').lean();
  const challengeIds = challenges.map((c) => c._id);

  const [totalSubmissions, pendingReviews, shortlisted, winners] = await Promise.all([
    Submission.countDocuments({ challengeId: { $in: challengeIds } }),
    Submission.countDocuments({ challengeId: { $in: challengeIds }, status: { $in: ['submitted', 'underReview'] } }),
    Submission.countDocuments({ challengeId: { $in: challengeIds }, status: 'shortlisted' }),
    Submission.countDocuments({ challengeId: { $in: challengeIds }, status: 'winner' })
  ]);

  res.status(200).json({
    success: true,
    message: 'Company stats loaded',
    data: {
      totalChallenges: challenges.length,
      activeChallenges: challenges.filter((c) => c.status === 'active').length,
      totalSubmissions,
      pendingReviews,
      shortlisted,
      winners,
      hiresMade: company.totalHires ?? 0
    }
  });
}

/**
 * Get innovator stats calculated from real submissions and certificates.
 */
export async function getInnovatorStats(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const userId = new mongoose.Types.ObjectId(req.user.userId);

  const [statusCounts, user, certificatesCount, activeChallenges] = await Promise.all([
    Submission.aggregate([
      { $match: { userId } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ]),
    User.findById(userId).select('innovationScore').lean(),
    Certificate.countDocuments({ userId, isRevoked: false }),
    Challenge.countDocuments({ status: 'active', deadline: { $gt: new Date() } })
  ]);

  const counts: Record<string, number> = {};
  let totalSubmissions = 0;
  for (const row of statusCounts) {
    counts[String(row._id)] = row.count;
    totalSubmissions += row.count;
  }

  res.status(200).json({
    success: true,
    message: 'Innovator stats loaded',
    data: {
      totalSubmissions,
      pendingSubmissions: (counts.submitted ?? 0) + (counts.underReview ?? 0),
      shortlistedSubmissions: counts.shortlisted ?? 0,
      acceptedSubmissions: counts.winner ?? 0,
      rejectedSubmissions: counts.rejected ?? 0,
      availableChallenges: activeChallenges,
      activeChallenges,
      innovationScore: user?.innovationScore ?? 0,
      certificates: certificatesCount
    }
  });
}

/**
 * Get leaderboard entries using real submission counts, wins, and innovation scores.
 */
export async function getLeaderboard(req: Request, res: Response): Promise<void> {
  const { page, limit, skip } = parsePagination(req.query.page, req.query.limit, 20, 100);
  const category = String(req.query.category ?? 'contributors');

  if (category === 'teams') {
    const Team = mongoose.model('Team');
    const [teams, total] = await Promise.all([
      Team.find({ status: { $ne: 'disbanded' } }).skip(skip).limit(limit).lean(),
      Team.countDocuments({ status: { $ne: 'disbanded' } })
    ]);
    const teamChallengeCounts = await Submission.aggregate([
      { $match: { challengeId: { $in: teams.map((t: any) => t.challengeId).filter(Boolean) } } },
      { $group: { _id: '$challengeId', count: { $sum: 1 } } }
    ]);
    const challengeSubMap = new Map(teamChallengeCounts.map((r: any) => [String(r._id), r.count]));
    const data = teams.map((team: any, index: number) => ({
      rank: skip + index + 1,
      id: String(team._id),
      name: team.name,
      avatar: team.logo || '',
      memberCount: Array.isArray(team.members) ? team.members.length : 0,
      score: challengeSubMap.get(String(team.challengeId)) ?? 0,
      wins: 0,
      skills: []
    }));
    res.status(200).json({
      success: true,
      message: 'Leaderboard loaded',
      data,
      meta: { page, limit, total, pages: Math.ceil(total / limit) }
    });
    return;
  }

  const users = await User.find({ role: 'innovator', isActive: true })
    .select('name avatar innovationScore')
    .sort({ innovationScore: -1, createdAt: 1 })
    .skip(skip)
    .limit(limit)
    .lean();

  const total = await User.countDocuments({ role: 'innovator', isActive: true });
  const userIds = users.map((u) => u._id);

  const [profiles, subCounts] = await Promise.all([
    InnovatorProfile.find({ userId: { $in: userIds } }).lean(),
    Submission.aggregate([
      { $match: { userId: { $in: userIds } } },
      {
        $group: {
          _id: '$userId',
          submissions: { $sum: 1 },
          wins: { $sum: { $cond: [{ $eq: ['$status', 'winner'] }, 1, 0] } }
        }
      }
    ])
  ]);

  const profileMap = new Map(profiles.map((p) => [String(p.userId), p]));
  const subMap = new Map(subCounts.map((s: any) => [String(s._id), s]));

  let data = users.map((user, index) => {
    const profile = profileMap.get(String(user._id));
    const stats = subMap.get(String(user._id));
    return {
      rank: skip + index + 1,
      userId: String(user._id),
      name: user.name,
      avatar: user.avatar || '',
      bio: profile?.bio || '',
      innovationScore: user.innovationScore ?? 0,
      wins: stats?.wins ?? profile?.totalWins ?? 0,
      submissions: stats?.submissions ?? 0,
      skills: profile?.skills ?? []
    };
  });

  if (category === 'wins') {
    data = data.sort((a, b) => b.wins - a.wins || b.innovationScore - a.innovationScore).map((entry, idx) => ({
      ...entry,
      rank: skip + idx + 1
    }));
  }

  res.status(200).json({
    success: true,
    message: 'Leaderboard loaded',
    data,
    meta: { page, limit, total, pages: Math.ceil(total / limit) }
  });
}
