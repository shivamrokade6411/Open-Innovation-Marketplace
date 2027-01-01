/*
 * Purpose: Challenge management controller with ownership checks, safe regex, cache invalidation, and real analytics.
 */

import crypto from 'crypto';
import type { Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Challenge } from '../models/Challenge.model';
import { Submission } from '../models/Submission.model';
import { Company } from '../models/Company.model';
import { User } from '../models/User.model';
import { safeCacheDelPattern, safeCacheGet, safeCacheSet } from '../config/redis';
import { createNotification } from '../services/notification.service';
import { emitChallengeEvent } from '../sockets/challenges.socket';
import { AppError, forbidden, notFound, unauthorized, validationError } from '../middleware/errorHandler.middleware';
import { assignReviewersSchema, challengeSchema, updateChallengeSchema } from '../validators/challenge.validator';
import { escapeRegex, parsePagination, safeRegex } from '../utils/security.utils';

const challengeQuerySchema = z.object({
  category: z.string().trim().max(60).optional(),
  difficulty: z.string().trim().max(100).optional(),
  status: z.enum(['draft', 'active', 'review', 'completed', 'cancelled', 'all']).optional(),
  prizeMin: z.coerce.number().nonnegative().optional(),
  prizeMax: z.coerce.number().nonnegative().optional(),
  deadlineBefore: z.string().optional(),
  deadlineAfter: z.string().optional(),
  techStack: z.string().trim().max(300).optional(),
  remoteOnly: z.coerce.boolean().optional(),
  search: z.string().trim().max(120).optional(),
  sortBy: z.enum(['newest', 'prize', 'deadline', 'popularity', 'participants']).optional(),
  page: z.coerce.number().optional(),
  limit: z.coerce.number().optional(),
  industry: z.string().trim().max(80).optional(),
  company: z.string().trim().max(120).optional(),
  skill: z.string().trim().max(300).optional()
});

function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `${base || 'challenge'}-${suffix}`;
}

async function invalidateChallengeCaches(): Promise<void> {
  await safeCacheDelPattern('challenges:*');
}

async function assertChallengeOwnerOrAdmin(challengeId: string, req: Request) {
  if (!req.user) {
    throw unauthorized('Authentication required');
  }
  if (!mongoose.isValidObjectId(challengeId)) {
    throw validationError('Invalid challenge ID');
  }
  const challenge = await Challenge.findById(challengeId);
  if (!challenge) {
    throw notFound('Challenge not found');
  }
  if (req.user.role === 'admin') {
    return challenge;
  }
  const company = await Company.findOne({ userId: req.user.userId }).select('_id').lean();
  const isOwner = Boolean(company && String(challenge.companyId) === String(company._id));
  if (!isOwner) {
    throw forbidden('You do not have permission to manage this challenge');
  }
  return challenge;
}

export async function assignReviewers(req: Request, res: Response): Promise<void> {
  const challenge = await assertChallengeOwnerOrAdmin(req.params.id, req);
  const { reviewerEmails } = assignReviewersSchema.parse(req.body);

  const users = reviewerEmails.length > 0
    ? await User.find({ email: { $in: reviewerEmails }, isActive: true }).select('_id name email role').lean()
    : [];

  const foundEmails = new Set(users.map((u) => u.email.toLowerCase()));
  const missing = reviewerEmails.filter((e) => !foundEmails.has(e));
  if (missing.length > 0) {
    throw validationError(`No active user account found for reviewer email(s): ${missing.join(', ')}`);
  }

  const previousIds = new Set((challenge.assignedReviewers ?? []).map((id: any) => String(id)));
  const nextIds = users.map((u) => String(u._id));
  challenge.assignedReviewers = nextIds;
  await challenge.save();
  await invalidateChallengeCaches();

  const newlyAssigned = nextIds.filter((id) => !previousIds.has(id));
  await Promise.all(
    newlyAssigned.map((reviewerId) =>
      createNotification(reviewerId, 'challenge', {
        title: 'Assigned as challenge reviewer',
        body: `You have been assigned to review submissions for "${challenge.title}".`,
        data: { challengeId: String(challenge._id), slug: (challenge as any).slug }
      }).catch(() => undefined)
    )
  );

  res.status(200).json({
    success: true,
    message: 'Assigned reviewers updated',
    data: {
      challengeId: String(challenge._id),
      reviewers: users.map((u) => ({ id: String(u._id), _id: String(u._id), name: u.name, email: u.email, role: u.role }))
    }
  });
}

export async function getAssignedReviewChallenges(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const challenges = await Challenge.find({ assignedReviewers: req.user.userId })
    .populate('companyId', 'companyName logo slug')
    .sort({ deadline: 1 })
    .lean();
  res.status(200).json({ success: true, message: 'Assigned challenges loaded', data: challenges });
}

async function buildChallengeFilter(
  query: z.infer<typeof challengeQuerySchema>,
  isAdmin: boolean
): Promise<Record<string, unknown>> {
  const filter: Record<string, unknown> = {};

  if (query.category && query.category !== 'all') {
    filter.category = safeRegex(query.category, 60);
  }
  if (query.difficulty && query.difficulty !== 'all') {
    const diffs = query.difficulty
      .split(',')
      .map((entry) => entry.trim())
      .filter((entry) => ['easy', 'medium', 'hard', 'expert'].includes(entry));
    if (diffs.length > 0) filter.difficulty = { $in: diffs };
  }

  // Default open marketplace to strictly active, non-expired challenges
  if (query.status === 'all') {
    if (!isAdmin) {
      filter.status = { $in: ['active', 'review', 'completed'] };
    }
  } else if (query.status) {
    if (!isAdmin && (query.status === 'draft' || query.status === 'cancelled')) {
      filter.status = 'active';
      filter.deadline = { $gt: new Date() };
    } else {
      filter.status = query.status;
    }
  } else if (!isAdmin) {
    filter.status = 'active';
    filter.deadline = { $gt: new Date() };
  }

  if (query.deadlineBefore || query.deadlineAfter) {
    const deadlineFilter: Record<string, Date> = {};
    if (query.deadlineBefore && !Number.isNaN(Date.parse(query.deadlineBefore))) {
      deadlineFilter.$lte = new Date(query.deadlineBefore);
    }
    if (query.deadlineAfter && !Number.isNaN(Date.parse(query.deadlineAfter))) {
      deadlineFilter.$gte = new Date(query.deadlineAfter);
    }
    if (Object.keys(deadlineFilter).length > 0) filter.deadline = deadlineFilter;
  }

  if (query.remoteOnly) filter.isRemote = true;

  const skillFilters = [query.techStack, query.skill]
    .filter(Boolean)
    .flatMap((raw) => String(raw).split(',').map((s) => s.trim()).filter(Boolean))
    .slice(0, 15);
  if (skillFilters.length > 0) {
    filter.techStack = { $in: skillFilters.map((s) => safeRegex(s, 60)) };
  }

  if (query.prizeMin !== undefined || query.prizeMax !== undefined) {
    filter['prizes.total'] = {
      ...(query.prizeMin !== undefined ? { $gte: query.prizeMin } : {}),
      ...(query.prizeMax !== undefined ? { $lte: query.prizeMax } : {})
    };
  }

  let matchingCompanyIds: mongoose.Types.ObjectId[] = [];
  let filterByCompany = false;

  if (query.industry && query.industry !== 'all') {
    const industryRegex = safeRegex(query.industry, 80);
    const companies = await Company.find({ industry: industryRegex }).select('_id').lean();
    matchingCompanyIds = companies.map((c) => c._id as unknown as mongoose.Types.ObjectId);
    filterByCompany = true;
    filter.$and = [
      ...((filter.$and as Record<string, unknown>[]) ?? []),
      {
        $or: [
          { industry: industryRegex },
          ...(matchingCompanyIds.length > 0 ? [{ companyId: { $in: matchingCompanyIds } }] : [])
        ]
      }
    ];
  }

  if (query.company) {
    const isId = mongoose.isValidObjectId(query.company);
    const companies = await Company.find(
      isId ? { _id: query.company } : { companyName: safeRegex(query.company, 100) }
    )
      .select('_id')
      .lean();
    const ids = companies.map((c) => c._id as unknown as mongoose.Types.ObjectId);
    if (filterByCompany) {
      const intersection = matchingCompanyIds.filter((id) => ids.some((cid) => String(cid) === String(id)));
      filter.companyId = { $in: intersection };
    } else {
      filter.companyId = { $in: ids };
    }
  }

  if (query.search) {
    const searchRegex = safeRegex(query.search, 120);
    const companiesMatchingSearch = await Company.find({
      $or: [{ companyName: searchRegex }, { industry: searchRegex }]
    })
      .select('_id')
      .lean();
    const searchCompanyIds = companiesMatchingSearch.map((c) => c._id);

    const orClauses: Record<string, unknown>[] = [
      { title: searchRegex },
      { description: searchRegex },
      { tags: searchRegex },
      { techStack: searchRegex }
    ];
    if (searchCompanyIds.length > 0) {
      orClauses.push({ companyId: { $in: searchCompanyIds } });
    }
    filter.$and = [...((filter.$and as Record<string, unknown>[]) ?? []), { $or: orClauses }];
  }

  return filter;
}

export async function createChallenge(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'company') {
    throw forbidden('Only companies can post challenges');
  }
  const payload = challengeSchema.parse(req.body);
  const company = await Company.findOne({ userId: req.user.userId });
  if (!company) {
    throw new AppError('Company profile not found', 404, 'COMPANY_NOT_FOUND');
  }

  const totalPrize =
    payload.prizes.total ??
    (Number(payload.prizes.first ?? 0) + Number(payload.prizes.second ?? 0) + Number(payload.prizes.third ?? 0));

  const startDate = new Date(payload.startDate);
  const deadline = new Date(payload.deadline);
  if (deadline.getTime() <= startDate.getTime()) {
    throw validationError('Deadline must be after the start date');
  }

  const challenge = await Challenge.create({
    companyId: company._id,
    slug: slugifyTitle(payload.title),
    title: payload.title,
    description: payload.description,
    problemStatement: payload.problemStatement,
    expectedSolution: payload.expectedSolution ?? '',
    expectedOutcome: payload.expectedOutcome ?? payload.expectedSolution ?? '',
    eligibility: payload.eligibility ?? 'Open to students from any college or university.',
    participationType: payload.participationType ?? 'both',
    ...(payload.evaluationCriteria && payload.evaluationCriteria.length > 0 ? { evaluationCriteria: payload.evaluationCriteria } : {}),
    techStack: payload.techStack,
    category: payload.category,
    difficulty: payload.difficulty,
    industry: payload.industry || company.industry || 'Other',
    prizes: {
      first: payload.prizes.first ?? 0,
      second: payload.prizes.second ?? 0,
      third: payload.prizes.third ?? 0,
      total: totalPrize
    },
    deadline,
    startDate,
    status: payload.status === 'active' ? 'active' : 'draft',
    tags: payload.tags,
    requirements: payload.requirements,
    maxParticipants: payload.maxParticipants ?? 0,
    maxTeamSize: payload.maxTeamSize ?? 5,
    currentParticipants: 0,
    submissionsCount: 0,
    views: 0,
    isRemote: payload.isRemote ?? true,
    attachments: payload.attachments,
    aiSummary: ''
  });

  await Company.findByIdAndUpdate(company._id, { $inc: { totalChallenges: 1 } });
  await invalidateChallengeCaches();

  if (challenge.status === 'active') {
    emitChallengeEvent(req.app.get('io'), 'challenge_published', challenge);
  }

  res.status(201).json({ success: true, message: 'Challenge created', data: challenge.toObject() });
}

export async function getChallenges(req: Request, res: Response): Promise<void> {
  const query = challengeQuerySchema.parse(req.query);
  const isAdmin = req.user?.role === 'admin';
  const { page, limit, skip } = parsePagination(query.page, query.limit, 12, 50);

  const cacheKey = isAdmin ? null : `challenges:${JSON.stringify({ ...query, page, limit })}`;
  if (cacheKey) {
    const cached = await safeCacheGet(cacheKey);
    if (cached) {
      res.status(200).json(JSON.parse(cached) as Record<string, unknown>);
      return;
    }
  }

  const filter = await buildChallengeFilter(query, isAdmin);
  const sortMap: Record<string, Record<string, 1 | -1>> = {
    newest: { createdAt: -1 },
    prize: { 'prizes.total': -1 },
    deadline: { deadline: 1 },
    popularity: { views: -1 },
    participants: { submissionsCount: -1, currentParticipants: -1 }
  };

  const [total, data] = await Promise.all([
    Challenge.countDocuments(filter),
    Challenge.find(filter)
      .populate('companyId', 'companyName logo slug description industry size location website verificationStatus')
      .sort(sortMap[query.sortBy ?? 'newest'])
      .skip(skip)
      .limit(limit)
      .lean()
  ]);

  const response = {
    success: true,
    message: 'Challenges loaded',
    data,
    meta: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
      hasMore: page * limit < total
    }
  };

  if (cacheKey) {
    await safeCacheSet(cacheKey, JSON.stringify(response), 120);
  }
  res.status(200).json(response);
}

export async function getChallengeById(req: Request, res: Response): Promise<void> {
  const identifier = String(req.params.id ?? '').trim();
  if (!identifier) {
    throw validationError('Challenge identifier is required');
  }

  const isMongoId = mongoose.isValidObjectId(identifier);
  const challenge = await Challenge.findOne(
    isMongoId
      ? { _id: identifier }
      : {
          $or: [
            { slug: identifier },
            { title: new RegExp(`^${escapeRegex(identifier.replace(/-/g, ' '))}$`, 'i') }
          ]
        }
  )
    .populate('companyId', 'companyName logo slug description industry size location website verificationStatus userId')
    .populate('assignedReviewers', 'name email role')
    .lean();

  if (!challenge) {
    throw notFound('Challenge not found');
  }

  const populatedCompany = challenge.companyId as any;
  const isOwner = Boolean(req.user && populatedCompany?.userId && String(populatedCompany.userId) === req.user.userId);
  const isAdmin = req.user?.role === 'admin';

  if ((challenge.status === 'draft' || challenge.status === 'cancelled') && !isOwner && !isAdmin) {
    throw notFound('Challenge not found');
  }

  // Strip private fields before returning publicly
  if (populatedCompany && typeof populatedCompany === 'object' && 'userId' in populatedCompany) {
    delete populatedCompany.userId;
  }
  if (!isOwner && !isAdmin) {
    delete (challenge as any).assignedReviewers;
  }

  await Challenge.findByIdAndUpdate(challenge._id, { $inc: { views: 1 } });
  res.status(200).json({ success: true, message: 'Challenge loaded', data: challenge });
}

export async function updateChallenge(req: Request, res: Response): Promise<void> {
  const challenge = await assertChallengeOwnerOrAdmin(req.params.id, req);
  const update = updateChallengeSchema.parse(req.body);

  if (update.prizes) {
    const mergedPrizes = {
      first: update.prizes.first ?? challenge.prizes?.first ?? 0,
      second: update.prizes.second ?? challenge.prizes?.second ?? 0,
      third: update.prizes.third ?? challenge.prizes?.third ?? 0,
      total: update.prizes.total
    };
    if (mergedPrizes.total === undefined) {
      mergedPrizes.total = mergedPrizes.first + mergedPrizes.second + mergedPrizes.third;
    }
    challenge.prizes = mergedPrizes;
    delete update.prizes;
  }

  if (update.deadline) challenge.deadline = new Date(update.deadline);
  if (update.startDate) challenge.startDate = new Date(update.startDate);
  delete update.deadline;
  delete update.startDate;

  challenge.set(update);
  await challenge.save();
  await invalidateChallengeCaches();

  if (challenge.status === 'active') {
    emitChallengeEvent(req.app.get('io'), 'challenge_updated', challenge);
  } else if (challenge.status === 'review' || challenge.status === 'completed' || challenge.status === 'cancelled') {
    emitChallengeEvent(req.app.get('io'), 'challenge_closed', challenge);
  }

  res.status(200).json({ success: true, message: 'Challenge updated', data: challenge.toObject() });
}

export async function deleteChallenge(req: Request, res: Response): Promise<void> {
  const challenge = await assertChallengeOwnerOrAdmin(req.params.id, req);
  challenge.status = 'cancelled';
  await challenge.save();
  await invalidateChallengeCaches();
  emitChallengeEvent(req.app.get('io'), 'challenge_closed', challenge);
  res.status(200).json({ success: true, message: 'Challenge closed/cancelled', data: null });
}

export async function publishChallenge(req: Request, res: Response): Promise<void> {
  const challenge = await assertChallengeOwnerOrAdmin(req.params.id, req);
  challenge.status = 'active';
  await challenge.save();
  await invalidateChallengeCaches();
  emitChallengeEvent(req.app.get('io'), 'challenge_published', challenge);
  res.status(200).json({ success: true, message: 'Challenge published', data: challenge.toObject() });
}

export async function closeChallenge(req: Request, res: Response): Promise<void> {
  const challenge = await assertChallengeOwnerOrAdmin(req.params.id, req);
  challenge.status = req.body?.status === 'completed' ? 'completed' : 'review';
  await challenge.save();
  await invalidateChallengeCaches();
  emitChallengeEvent(req.app.get('io'), 'challenge_closed', challenge);
  res.status(200).json({ success: true, message: 'Challenge closed', data: challenge.toObject() });
}

export async function getChallengeSubmissions(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  if (!mongoose.isValidObjectId(req.params.id)) throw validationError('Invalid challenge ID');
  const challenge = await Challenge.findById(req.params.id);
  if (!challenge) throw notFound('Challenge not found');

  const isAdmin = req.user.role === 'admin';
  const isAssignedReviewer = (challenge.assignedReviewers ?? []).some((id: any) => String(id) === req.user?.userId);
  let isOwner = false;
  if (!isAdmin && req.user.role === 'company') {
    const company = await Company.findOne({ userId: req.user.userId }).select('_id').lean();
    isOwner = Boolean(company && String(challenge.companyId) === String(company._id));
  }
  if (!isAdmin && !isOwner && !isAssignedReviewer) {
    throw forbidden('You do not have permission to view submissions for this challenge');
  }
  const { page, limit, skip } = parsePagination(req.query.page, req.query.limit, 20, 100);
  const [total, submissions] = await Promise.all([
    Submission.countDocuments({ challengeId: challenge._id }),
    Submission.find({ challengeId: challenge._id })
      .populate('userId', 'name avatar innovationScore')
      .sort({ score: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
  ]);

  res.status(200).json({
    success: true,
    message: 'Submissions loaded',
    data: submissions,
    meta: { page, limit, total, pages: Math.ceil(total / limit) }
  });
}

export async function getMyPostedChallenges(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw unauthorized('Authentication required');
  }
  const company = await Company.findOne({ userId: req.user.userId }).select('_id').lean();
  if (!company) {
    res.status(200).json({ success: true, message: 'Company challenges loaded', data: [] });
    return;
  }
  const { page, limit, skip } = parsePagination(req.query.page, req.query.limit, 20, 100);
  const [total, challenges] = await Promise.all([
    Challenge.countDocuments({ companyId: company._id }),
    Challenge.find({ companyId: company._id })
      .populate('assignedReviewers', 'name email role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
  ]);
  res.status(200).json({
    success: true,
    message: 'Company challenges loaded',
    data: challenges,
    meta: { page, limit, total, pages: Math.ceil(total / limit) }
  });
}

export async function getChallengeAnalytics(req: Request, res: Response): Promise<void> {
  const challenge = await assertChallengeOwnerOrAdmin(req.params.id, req);
  const [trend, scoreBuckets, statusBreakdown] = await Promise.all([
    Submission.aggregate([
      { $match: { challengeId: challenge._id } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', count: 1 } }
    ]),
    Submission.aggregate([
      { $match: { challengeId: challenge._id } },
      {
        $bucket: {
          groupBy: '$score',
          boundaries: [0, 20, 40, 60, 80, 101],
          default: 'unscored',
          output: { count: { $sum: 1 } }
        }
      },
      { $project: { _id: 0, bucket: { $toString: '$_id' }, count: 1 } }
    ]),
    Submission.aggregate([
      { $match: { challengeId: challenge._id } },
      { $group: { _id: '$status', count: { $sum: 1 } } }
    ])
  ]);

  const participantDemographics: Record<string, number> = {};
  for (const row of statusBreakdown) {
    participantDemographics[String(row._id)] = row.count;
  }

  res.status(200).json({
    success: true,
    message: 'Challenge analytics loaded',
    data: {
      challengeId: String(challenge._id),
      views: challenge.views ?? 0,
      totalSubmissions: challenge.submissionsCount ?? 0,
      submissionTrend: trend,
      scoreDistribution: scoreBuckets,
      participantDemographics
    }
  });
}
