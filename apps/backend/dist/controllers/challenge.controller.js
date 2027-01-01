"use strict";
/*
 * Purpose: Challenge management controller with ownership checks, safe regex, cache invalidation, and real analytics.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.assignReviewers = assignReviewers;
exports.getAssignedReviewChallenges = getAssignedReviewChallenges;
exports.createChallenge = createChallenge;
exports.getChallenges = getChallenges;
exports.getChallengeById = getChallengeById;
exports.updateChallenge = updateChallenge;
exports.deleteChallenge = deleteChallenge;
exports.publishChallenge = publishChallenge;
exports.closeChallenge = closeChallenge;
exports.getChallengeSubmissions = getChallengeSubmissions;
exports.getMyPostedChallenges = getMyPostedChallenges;
exports.getChallengeAnalytics = getChallengeAnalytics;
const crypto_1 = __importDefault(require("crypto"));
const mongoose_1 = __importDefault(require("mongoose"));
const zod_1 = require("zod");
const Challenge_model_1 = require("../models/Challenge.model");
const Submission_model_1 = require("../models/Submission.model");
const Company_model_1 = require("../models/Company.model");
const User_model_1 = require("../models/User.model");
const redis_1 = require("../config/redis");
const notification_service_1 = require("../services/notification.service");
const challenges_socket_1 = require("../sockets/challenges.socket");
const errorHandler_middleware_1 = require("../middleware/errorHandler.middleware");
const challenge_validator_1 = require("../validators/challenge.validator");
const security_utils_1 = require("../utils/security.utils");
const challengeQuerySchema = zod_1.z.object({
    category: zod_1.z.string().trim().max(60).optional(),
    difficulty: zod_1.z.string().trim().max(100).optional(),
    status: zod_1.z.enum(['draft', 'active', 'review', 'completed', 'cancelled', 'all']).optional(),
    prizeMin: zod_1.z.coerce.number().nonnegative().optional(),
    prizeMax: zod_1.z.coerce.number().nonnegative().optional(),
    deadlineBefore: zod_1.z.string().optional(),
    deadlineAfter: zod_1.z.string().optional(),
    techStack: zod_1.z.string().trim().max(300).optional(),
    remoteOnly: zod_1.z.coerce.boolean().optional(),
    search: zod_1.z.string().trim().max(120).optional(),
    sortBy: zod_1.z.enum(['newest', 'prize', 'deadline', 'popularity', 'participants']).optional(),
    page: zod_1.z.coerce.number().optional(),
    limit: zod_1.z.coerce.number().optional(),
    industry: zod_1.z.string().trim().max(80).optional(),
    company: zod_1.z.string().trim().max(120).optional(),
    skill: zod_1.z.string().trim().max(300).optional()
});
function slugifyTitle(title) {
    const base = title
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 64);
    const suffix = crypto_1.default.randomBytes(3).toString('hex');
    return `${base || 'challenge'}-${suffix}`;
}
async function invalidateChallengeCaches() {
    await (0, redis_1.safeCacheDelPattern)('challenges:*');
}
async function assertChallengeOwnerOrAdmin(challengeId, req) {
    if (!req.user) {
        throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
    }
    if (!mongoose_1.default.isValidObjectId(challengeId)) {
        throw (0, errorHandler_middleware_1.validationError)('Invalid challenge ID');
    }
    const challenge = await Challenge_model_1.Challenge.findById(challengeId);
    if (!challenge) {
        throw (0, errorHandler_middleware_1.notFound)('Challenge not found');
    }
    if (req.user.role === 'admin') {
        return challenge;
    }
    const company = await Company_model_1.Company.findOne({ userId: req.user.userId }).select('_id').lean();
    const isOwner = Boolean(company && String(challenge.companyId) === String(company._id));
    if (!isOwner) {
        throw (0, errorHandler_middleware_1.forbidden)('You do not have permission to manage this challenge');
    }
    return challenge;
}
async function assignReviewers(req, res) {
    const challenge = await assertChallengeOwnerOrAdmin(req.params.id, req);
    const { reviewerEmails } = challenge_validator_1.assignReviewersSchema.parse(req.body);
    const users = reviewerEmails.length > 0
        ? await User_model_1.User.find({ email: { $in: reviewerEmails }, isActive: true }).select('_id name email role').lean()
        : [];
    const foundEmails = new Set(users.map((u) => u.email.toLowerCase()));
    const missing = reviewerEmails.filter((e) => !foundEmails.has(e));
    if (missing.length > 0) {
        throw (0, errorHandler_middleware_1.validationError)(`No active user account found for reviewer email(s): ${missing.join(', ')}`);
    }
    const previousIds = new Set((challenge.assignedReviewers ?? []).map((id) => String(id)));
    const nextIds = users.map((u) => String(u._id));
    challenge.assignedReviewers = nextIds;
    await challenge.save();
    await invalidateChallengeCaches();
    const newlyAssigned = nextIds.filter((id) => !previousIds.has(id));
    await Promise.all(newlyAssigned.map((reviewerId) => (0, notification_service_1.createNotification)(reviewerId, 'challenge', {
        title: 'Assigned as challenge reviewer',
        body: `You have been assigned to review submissions for "${challenge.title}".`,
        data: { challengeId: String(challenge._id), slug: challenge.slug }
    }).catch(() => undefined)));
    res.status(200).json({
        success: true,
        message: 'Assigned reviewers updated',
        data: {
            challengeId: String(challenge._id),
            reviewers: users.map((u) => ({ id: String(u._id), _id: String(u._id), name: u.name, email: u.email, role: u.role }))
        }
    });
}
async function getAssignedReviewChallenges(req, res) {
    if (!req.user)
        throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
    const challenges = await Challenge_model_1.Challenge.find({ assignedReviewers: req.user.userId })
        .populate('companyId', 'companyName logo slug')
        .sort({ deadline: 1 })
        .lean();
    res.status(200).json({ success: true, message: 'Assigned challenges loaded', data: challenges });
}
async function buildChallengeFilter(query, isAdmin) {
    const filter = {};
    if (query.category && query.category !== 'all') {
        filter.category = (0, security_utils_1.safeRegex)(query.category, 60);
    }
    if (query.difficulty && query.difficulty !== 'all') {
        const diffs = query.difficulty
            .split(',')
            .map((entry) => entry.trim())
            .filter((entry) => ['easy', 'medium', 'hard', 'expert'].includes(entry));
        if (diffs.length > 0)
            filter.difficulty = { $in: diffs };
    }
    // Default open marketplace to strictly active, non-expired challenges
    if (query.status === 'all') {
        if (!isAdmin) {
            filter.status = { $in: ['active', 'review', 'completed'] };
        }
    }
    else if (query.status) {
        if (!isAdmin && (query.status === 'draft' || query.status === 'cancelled')) {
            filter.status = 'active';
            filter.deadline = { $gt: new Date() };
        }
        else {
            filter.status = query.status;
        }
    }
    else if (!isAdmin) {
        filter.status = 'active';
        filter.deadline = { $gt: new Date() };
    }
    if (query.deadlineBefore || query.deadlineAfter) {
        const deadlineFilter = {};
        if (query.deadlineBefore && !Number.isNaN(Date.parse(query.deadlineBefore))) {
            deadlineFilter.$lte = new Date(query.deadlineBefore);
        }
        if (query.deadlineAfter && !Number.isNaN(Date.parse(query.deadlineAfter))) {
            deadlineFilter.$gte = new Date(query.deadlineAfter);
        }
        if (Object.keys(deadlineFilter).length > 0)
            filter.deadline = deadlineFilter;
    }
    if (query.remoteOnly)
        filter.isRemote = true;
    const skillFilters = [query.techStack, query.skill]
        .filter(Boolean)
        .flatMap((raw) => String(raw).split(',').map((s) => s.trim()).filter(Boolean))
        .slice(0, 15);
    if (skillFilters.length > 0) {
        filter.techStack = { $in: skillFilters.map((s) => (0, security_utils_1.safeRegex)(s, 60)) };
    }
    if (query.prizeMin !== undefined || query.prizeMax !== undefined) {
        filter['prizes.total'] = {
            ...(query.prizeMin !== undefined ? { $gte: query.prizeMin } : {}),
            ...(query.prizeMax !== undefined ? { $lte: query.prizeMax } : {})
        };
    }
    let matchingCompanyIds = [];
    let filterByCompany = false;
    if (query.industry && query.industry !== 'all') {
        const industryRegex = (0, security_utils_1.safeRegex)(query.industry, 80);
        const companies = await Company_model_1.Company.find({ industry: industryRegex }).select('_id').lean();
        matchingCompanyIds = companies.map((c) => c._id);
        filterByCompany = true;
        filter.$and = [
            ...(filter.$and ?? []),
            {
                $or: [
                    { industry: industryRegex },
                    ...(matchingCompanyIds.length > 0 ? [{ companyId: { $in: matchingCompanyIds } }] : [])
                ]
            }
        ];
    }
    if (query.company) {
        const isId = mongoose_1.default.isValidObjectId(query.company);
        const companies = await Company_model_1.Company.find(isId ? { _id: query.company } : { companyName: (0, security_utils_1.safeRegex)(query.company, 100) })
            .select('_id')
            .lean();
        const ids = companies.map((c) => c._id);
        if (filterByCompany) {
            const intersection = matchingCompanyIds.filter((id) => ids.some((cid) => String(cid) === String(id)));
            filter.companyId = { $in: intersection };
        }
        else {
            filter.companyId = { $in: ids };
        }
    }
    if (query.search) {
        const searchRegex = (0, security_utils_1.safeRegex)(query.search, 120);
        const companiesMatchingSearch = await Company_model_1.Company.find({
            $or: [{ companyName: searchRegex }, { industry: searchRegex }]
        })
            .select('_id')
            .lean();
        const searchCompanyIds = companiesMatchingSearch.map((c) => c._id);
        const orClauses = [
            { title: searchRegex },
            { description: searchRegex },
            { tags: searchRegex },
            { techStack: searchRegex }
        ];
        if (searchCompanyIds.length > 0) {
            orClauses.push({ companyId: { $in: searchCompanyIds } });
        }
        filter.$and = [...(filter.$and ?? []), { $or: orClauses }];
    }
    return filter;
}
async function createChallenge(req, res) {
    if (!req.user || req.user.role !== 'company') {
        throw (0, errorHandler_middleware_1.forbidden)('Only companies can post challenges');
    }
    const payload = challenge_validator_1.challengeSchema.parse(req.body);
    const company = await Company_model_1.Company.findOne({ userId: req.user.userId });
    if (!company) {
        throw new errorHandler_middleware_1.AppError('Company profile not found', 404, 'COMPANY_NOT_FOUND');
    }
    const totalPrize = payload.prizes.total ??
        (Number(payload.prizes.first ?? 0) + Number(payload.prizes.second ?? 0) + Number(payload.prizes.third ?? 0));
    const startDate = new Date(payload.startDate);
    const deadline = new Date(payload.deadline);
    if (deadline.getTime() <= startDate.getTime()) {
        throw (0, errorHandler_middleware_1.validationError)('Deadline must be after the start date');
    }
    const challenge = await Challenge_model_1.Challenge.create({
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
    await Company_model_1.Company.findByIdAndUpdate(company._id, { $inc: { totalChallenges: 1 } });
    await invalidateChallengeCaches();
    if (challenge.status === 'active') {
        (0, challenges_socket_1.emitChallengeEvent)(req.app.get('io'), 'challenge_published', challenge);
    }
    res.status(201).json({ success: true, message: 'Challenge created', data: challenge.toObject() });
}
async function getChallenges(req, res) {
    const query = challengeQuerySchema.parse(req.query);
    const isAdmin = req.user?.role === 'admin';
    const { page, limit, skip } = (0, security_utils_1.parsePagination)(query.page, query.limit, 12, 50);
    const cacheKey = isAdmin ? null : `challenges:${JSON.stringify({ ...query, page, limit })}`;
    if (cacheKey) {
        const cached = await (0, redis_1.safeCacheGet)(cacheKey);
        if (cached) {
            res.status(200).json(JSON.parse(cached));
            return;
        }
    }
    const filter = await buildChallengeFilter(query, isAdmin);
    const sortMap = {
        newest: { createdAt: -1 },
        prize: { 'prizes.total': -1 },
        deadline: { deadline: 1 },
        popularity: { views: -1 },
        participants: { submissionsCount: -1, currentParticipants: -1 }
    };
    const [total, data] = await Promise.all([
        Challenge_model_1.Challenge.countDocuments(filter),
        Challenge_model_1.Challenge.find(filter)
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
        await (0, redis_1.safeCacheSet)(cacheKey, JSON.stringify(response), 120);
    }
    res.status(200).json(response);
}
async function getChallengeById(req, res) {
    const identifier = String(req.params.id ?? '').trim();
    if (!identifier) {
        throw (0, errorHandler_middleware_1.validationError)('Challenge identifier is required');
    }
    const isMongoId = mongoose_1.default.isValidObjectId(identifier);
    const challenge = await Challenge_model_1.Challenge.findOne(isMongoId
        ? { _id: identifier }
        : {
            $or: [
                { slug: identifier },
                { title: new RegExp(`^${(0, security_utils_1.escapeRegex)(identifier.replace(/-/g, ' '))}$`, 'i') }
            ]
        })
        .populate('companyId', 'companyName logo slug description industry size location website verificationStatus userId')
        .populate('assignedReviewers', 'name email role')
        .lean();
    if (!challenge) {
        throw (0, errorHandler_middleware_1.notFound)('Challenge not found');
    }
    const populatedCompany = challenge.companyId;
    const isOwner = Boolean(req.user && populatedCompany?.userId && String(populatedCompany.userId) === req.user.userId);
    const isAdmin = req.user?.role === 'admin';
    if ((challenge.status === 'draft' || challenge.status === 'cancelled') && !isOwner && !isAdmin) {
        throw (0, errorHandler_middleware_1.notFound)('Challenge not found');
    }
    // Strip private fields before returning publicly
    if (populatedCompany && typeof populatedCompany === 'object' && 'userId' in populatedCompany) {
        delete populatedCompany.userId;
    }
    if (!isOwner && !isAdmin) {
        delete challenge.assignedReviewers;
    }
    await Challenge_model_1.Challenge.findByIdAndUpdate(challenge._id, { $inc: { views: 1 } });
    res.status(200).json({ success: true, message: 'Challenge loaded', data: challenge });
}
async function updateChallenge(req, res) {
    const challenge = await assertChallengeOwnerOrAdmin(req.params.id, req);
    const update = challenge_validator_1.updateChallengeSchema.parse(req.body);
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
    if (update.deadline)
        challenge.deadline = new Date(update.deadline);
    if (update.startDate)
        challenge.startDate = new Date(update.startDate);
    delete update.deadline;
    delete update.startDate;
    challenge.set(update);
    await challenge.save();
    await invalidateChallengeCaches();
    if (challenge.status === 'active') {
        (0, challenges_socket_1.emitChallengeEvent)(req.app.get('io'), 'challenge_updated', challenge);
    }
    else if (challenge.status === 'review' || challenge.status === 'completed' || challenge.status === 'cancelled') {
        (0, challenges_socket_1.emitChallengeEvent)(req.app.get('io'), 'challenge_closed', challenge);
    }
    res.status(200).json({ success: true, message: 'Challenge updated', data: challenge.toObject() });
}
async function deleteChallenge(req, res) {
    const challenge = await assertChallengeOwnerOrAdmin(req.params.id, req);
    challenge.status = 'cancelled';
    await challenge.save();
    await invalidateChallengeCaches();
    (0, challenges_socket_1.emitChallengeEvent)(req.app.get('io'), 'challenge_closed', challenge);
    res.status(200).json({ success: true, message: 'Challenge closed/cancelled', data: null });
}
async function publishChallenge(req, res) {
    const challenge = await assertChallengeOwnerOrAdmin(req.params.id, req);
    challenge.status = 'active';
    await challenge.save();
    await invalidateChallengeCaches();
    (0, challenges_socket_1.emitChallengeEvent)(req.app.get('io'), 'challenge_published', challenge);
    res.status(200).json({ success: true, message: 'Challenge published', data: challenge.toObject() });
}
async function closeChallenge(req, res) {
    const challenge = await assertChallengeOwnerOrAdmin(req.params.id, req);
    challenge.status = req.body?.status === 'completed' ? 'completed' : 'review';
    await challenge.save();
    await invalidateChallengeCaches();
    (0, challenges_socket_1.emitChallengeEvent)(req.app.get('io'), 'challenge_closed', challenge);
    res.status(200).json({ success: true, message: 'Challenge closed', data: challenge.toObject() });
}
async function getChallengeSubmissions(req, res) {
    if (!req.user)
        throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
    if (!mongoose_1.default.isValidObjectId(req.params.id))
        throw (0, errorHandler_middleware_1.validationError)('Invalid challenge ID');
    const challenge = await Challenge_model_1.Challenge.findById(req.params.id);
    if (!challenge)
        throw (0, errorHandler_middleware_1.notFound)('Challenge not found');
    const isAdmin = req.user.role === 'admin';
    const isAssignedReviewer = (challenge.assignedReviewers ?? []).some((id) => String(id) === req.user?.userId);
    let isOwner = false;
    if (!isAdmin && req.user.role === 'company') {
        const company = await Company_model_1.Company.findOne({ userId: req.user.userId }).select('_id').lean();
        isOwner = Boolean(company && String(challenge.companyId) === String(company._id));
    }
    if (!isAdmin && !isOwner && !isAssignedReviewer) {
        throw (0, errorHandler_middleware_1.forbidden)('You do not have permission to view submissions for this challenge');
    }
    const { page, limit, skip } = (0, security_utils_1.parsePagination)(req.query.page, req.query.limit, 20, 100);
    const [total, submissions] = await Promise.all([
        Submission_model_1.Submission.countDocuments({ challengeId: challenge._id }),
        Submission_model_1.Submission.find({ challengeId: challenge._id })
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
async function getMyPostedChallenges(req, res) {
    if (!req.user) {
        throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
    }
    const company = await Company_model_1.Company.findOne({ userId: req.user.userId }).select('_id').lean();
    if (!company) {
        res.status(200).json({ success: true, message: 'Company challenges loaded', data: [] });
        return;
    }
    const { page, limit, skip } = (0, security_utils_1.parsePagination)(req.query.page, req.query.limit, 20, 100);
    const [total, challenges] = await Promise.all([
        Challenge_model_1.Challenge.countDocuments({ companyId: company._id }),
        Challenge_model_1.Challenge.find({ companyId: company._id })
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
async function getChallengeAnalytics(req, res) {
    const challenge = await assertChallengeOwnerOrAdmin(req.params.id, req);
    const [trend, scoreBuckets, statusBreakdown] = await Promise.all([
        Submission_model_1.Submission.aggregate([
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
        Submission_model_1.Submission.aggregate([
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
        Submission_model_1.Submission.aggregate([
            { $match: { challengeId: challenge._id } },
            { $group: { _id: '$status', count: { $sum: 1 } } }
        ])
    ]);
    const participantDemographics = {};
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
