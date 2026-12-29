/*
 * Purpose: Company profile and directory controller.
 */

import type { Request, Response } from 'express';
import { Company } from '../models/Company.model';
import { Challenge } from '../models/Challenge.model';
import { Submission } from '../models/Submission.model';
import { notFound } from '../middleware/errorHandler.middleware';
import { parsePagination } from '../utils/security.utils';

export async function getCompanies(req: Request, res: Response): Promise<void> {
  const { page, limit, skip } = parsePagination(req.query.page, req.query.limit, 24, 100);
  const filter = { verificationStatus: 'verified' };
  const [total, companies] = await Promise.all([
    Company.countDocuments(filter),
    Company.find(filter)
      .select('companyName slug logo description industry website size location verificationStatus totalChallenges totalHires rating')
      .sort({ totalChallenges: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
  ]);

  res.status(200).json({
    success: true,
    data: companies,
    meta: { page, limit, total, pages: Math.ceil(total / limit) }
  });
}

export async function getCompanyBySlug(req: Request, res: Response): Promise<void> {
  const { slug } = req.params;
  const company = await Company.findOne({ slug })
    .select('companyName slug logo description industry website size location verificationStatus totalChallenges totalHires rating socialLinks createdAt')
    .lean();

  if (!company) {
    throw notFound('Company profile not found');
  }

  // Only expose published/public challenges publicly
  const challenges = await Challenge.find({
    companyId: company._id,
    status: { $in: ['active', 'review', 'completed'] }
  })
    .sort({ createdAt: -1 })
    .lean();
  const challengeIds = challenges.map((c) => c._id);

  const [winners, totalSubmissions] = await Promise.all([
    Submission.find({ challengeId: { $in: challengeIds }, status: 'winner' })
      .populate('userId', 'name avatar')
      .populate('challengeId', 'title slug')
      .lean(),
    Submission.countDocuments({ challengeId: { $in: challengeIds } })
  ]);

  const totalViews = challenges.reduce((sum, c) => sum + (c.views || 0), 0);

  res.status(200).json({
    success: true,
    data: {
      company,
      challenges,
      winners,
      stats: {
        totalViews,
        totalSubmissions,
        activeCount: challenges.filter((c) => c.status === 'active').length,
        completedCount: challenges.filter((c) => c.status === 'completed').length
      }
    }
  });
}
