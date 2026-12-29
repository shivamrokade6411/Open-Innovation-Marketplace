/*
 * Purpose: Platform administrator actions controller with strict validation, safe pagination, and real aggregations.
 */

import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { User } from '../models/User.model';
import { Company } from '../models/Company.model';
import { Challenge } from '../models/Challenge.model';
import { Submission } from '../models/Submission.model';
import { Payment } from '../models/Payment.model';
import { AppError, notFound, validationError } from '../middleware/errorHandler.middleware';
import { parsePagination, safeRegex } from '../utils/security.utils';

const ALLOWED_CHALLENGE_STATUSES = ['draft', 'active', 'review', 'completed', 'cancelled'];
const ALLOWED_SUBMISSION_STATUSES = ['submitted', 'underReview', 'shortlisted', 'winner', 'rejected'];
const ALLOWED_VERIFICATION_STATUSES = ['pending', 'verified', 'rejected'];

export async function getUsers(req: Request, res: Response): Promise<void> {
  const { page, limit, skip } = parsePagination(req.query.page, req.query.limit, 25, 100);
  const filter: Record<string, unknown> = {};

  if (req.query.search) {
    const regex = safeRegex(String(req.query.search), 100);
    filter.$or = [{ name: regex }, { email: regex }];
  }
  if (req.query.role && ['admin', 'company', 'innovator'].includes(String(req.query.role))) {
    filter.role = String(req.query.role);
  }

  const [total, users, companies] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .select('name email role avatar innovationScore isVerified isActive createdAt updatedAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Company.find().select('userId companyName slug verificationStatus industry').lean()
  ]);

  const companyByUser = new Map(companies.map((c) => [String(c.userId), c]));
  const enriched = users.map((u) => {
    const company = companyByUser.get(String(u._id));
    return {
      ...u,
      id: String(u._id),
      company: company
        ? {
            _id: String(company._id),
            companyName: company.companyName,
            slug: company.slug,
            verificationStatus: company.verificationStatus,
            industry: company.industry
          }
        : null
    };
  });

  res.status(200).json({
    success: true,
    data: enriched,
    meta: { page, limit, total, pages: Math.ceil(total / limit) }
  });
}

export async function verifyCompany(req: Request, res: Response): Promise<void> {
  const { companyId } = req.params;
  const { status } = req.body;

  if (!mongoose.isValidObjectId(companyId)) {
    throw validationError('Invalid company ID');
  }
  if (!status || !ALLOWED_VERIFICATION_STATUSES.includes(status)) {
    throw new AppError('Invalid verification status', 400, 'INVALID_VERIFICATION_STATUS');
  }

  // Accept either Company._id or User._id for backward compatibility
  let company = await Company.findById(companyId);
  if (!company) {
    company = await Company.findOne({ userId: companyId });
  }
  if (!company) {
    throw notFound('Company profile not found');
  }

  company.verificationStatus = status;
  await company.save();

  res.status(200).json({ success: true, message: `Company marked as ${status}`, data: company });
}

export async function moderateChallenge(req: Request, res: Response): Promise<void> {
  const { challengeId } = req.params;
  const { status } = req.body;

  if (!mongoose.isValidObjectId(challengeId)) {
    throw validationError('Invalid challenge ID');
  }
  if (!status || !ALLOWED_CHALLENGE_STATUSES.includes(status)) {
    throw validationError(`Invalid challenge status. Allowed: ${ALLOWED_CHALLENGE_STATUSES.join(', ')}`);
  }

  const challenge = await Challenge.findByIdAndUpdate(challengeId, { status }, { new: true });
  if (!challenge) {
    throw notFound('Challenge not found');
  }

  res.status(200).json({ success: true, message: `Challenge updated to ${status}`, data: challenge });
}

export async function moderateSubmission(req: Request, res: Response): Promise<void> {
  const { submissionId } = req.params;
  const { status } = req.body;

  if (!mongoose.isValidObjectId(submissionId)) {
    throw validationError('Invalid submission ID');
  }
  if (!status || !ALLOWED_SUBMISSION_STATUSES.includes(status)) {
    throw validationError(`Invalid submission status. Allowed: ${ALLOWED_SUBMISSION_STATUSES.join(', ')}`);
  }

  const submission = await Submission.findByIdAndUpdate(submissionId, { status }, { new: true });
  if (!submission) {
    throw notFound('Submission not found');
  }

  res.status(200).json({ success: true, message: `Submission updated to ${status}`, data: submission });
}

export async function getPaymentsList(req: Request, res: Response): Promise<void> {
  const { page, limit, skip } = parsePagination(req.query.page, req.query.limit, 25, 100);
  const [total, payments] = await Promise.all([
    Payment.countDocuments(),
    Payment.find().populate('userId', 'name email').sort({ createdAt: -1 }).skip(skip).limit(limit).lean()
  ]);

  res.status(200).json({
    success: true,
    data: payments,
    meta: { page, limit, total, pages: Math.ceil(total / limit) }
  });
}

export async function getPlatformAnalytics(_req: Request, res: Response): Promise<void> {
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5);
  sixMonthsAgo.setDate(1);
  sixMonthsAgo.setHours(0, 0, 0, 0);

  const [
    usersCount,
    innovatorsCount,
    companiesCount,
    verifiedCompaniesCount,
    challengesCount,
    activeChallenges,
    submissionsCount,
    submissionStatusAgg,
    monthlyUsersAgg,
    monthlySubmissionsAgg
  ] = await Promise.all([
    User.countDocuments(),
    User.countDocuments({ role: 'innovator' }),
    Company.countDocuments(),
    Company.countDocuments({ verificationStatus: 'verified' }),
    Challenge.countDocuments(),
    Challenge.countDocuments({ status: 'active' }),
    Submission.countDocuments(),
    Submission.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    User.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          users: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    Submission.aggregate([
      { $match: { createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          submissions: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ])
  ]);

  const submissionBreakdown: Record<string, number> = {};
  for (const row of submissionStatusAgg) {
    submissionBreakdown[String(row._id)] = row.count;
  }

  const usersByMonth = new Map(monthlyUsersAgg.map((r: any) => [String(r._id), r.users]));
  const subsByMonth = new Map(monthlySubmissionsAgg.map((r: any) => [String(r._id), r.submissions]));
  const activitySeries: Array<{ month: string; users: number; submissions: number }> = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleString('en-US', { month: 'short' });
    activitySeries.push({
      month: label,
      users: usersByMonth.get(key) ?? 0,
      submissions: subsByMonth.get(key) ?? 0
    });
  }

  res.status(200).json({
    success: true,
    data: {
      metrics: {
        users: usersCount,
        innovators: innovatorsCount,
        companies: companiesCount,
        verifiedCompanies: verifiedCompaniesCount,
        challenges: challengesCount,
        activeChallenges,
        submissions: submissionsCount,
        submissionBreakdown,
        paymentsEnabled: false
      },
      activitySeries
    }
  });
}
