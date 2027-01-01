"use strict";
/*
 * Purpose: Submission lifecycle controller with strict ownership checks,
 * safe file uploads, real winner stats updates, and real-time notifications.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSubmission = createSubmission;
exports.getSubmissionById = getSubmissionById;
exports.updateSubmission = updateSubmission;
exports.reviewSubmission = reviewSubmission;
exports.shortlistSubmission = shortlistSubmission;
exports.selectWinner = selectWinner;
exports.getMySubmissions = getMySubmissions;
exports.getSubmissionsByChallenge = getSubmissionsByChallenge;
exports.getLiveSubmissionStats = getLiveSubmissionStats;
const crypto_1 = __importDefault(require("crypto"));
const path_1 = __importDefault(require("path"));
const mongoose_1 = __importDefault(require("mongoose"));
const Submission_model_1 = require("../models/Submission.model");
const Challenge_model_1 = require("../models/Challenge.model");
const Company_model_1 = require("../models/Company.model");
const User_model_1 = require("../models/User.model");
const InnovatorProfile_model_1 = require("../models/InnovatorProfile.model");
const cloudinary_service_1 = require("../services/cloudinary.service");
const notification_service_1 = require("../services/notification.service");
const aiProcessingQueue_1 = require("../jobs/aiProcessingQueue");
const errorHandler_middleware_1 = require("../middleware/errorHandler.middleware");
const submission_validator_1 = require("../validators/submission.validator");
const security_utils_1 = require("../utils/security.utils");
function assertFileSignature(file) {
    if (!(0, security_utils_1.hasValidFileSignature)(file.buffer, file.mimetype)) {
        throw (0, errorHandler_middleware_1.validationError)(`File "${file.originalname}" contents do not match declared type ${file.mimetype}`);
    }
}
function makeSafeUploadId(userId, originalName) {
    const base = path_1.default
        .basename(originalName, path_1.default.extname(originalName))
        .replace(/[^a-zA-Z0-9_-]/g, '')
        .slice(0, 32) || 'file';
    return `${userId}-${Date.now()}-${crypto_1.default.randomBytes(4).toString('hex')}-${base}`;
}
async function assertCompanyOwnsSubmissionChallenge(submission, req) {
    if (!req.user)
        throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
    if (req.user.role === 'admin')
        return;
    if (req.user.role !== 'company')
        throw (0, errorHandler_middleware_1.forbidden)('Only challenge owners or admins can review submissions');
    const challenge = await Challenge_model_1.Challenge.findById(submission.challengeId).select('companyId').lean();
    if (!challenge)
        throw (0, errorHandler_middleware_1.notFound)('Challenge not found');
    const company = await Company_model_1.Company.findOne({ userId: req.user.userId }).select('_id').lean();
    if (!company || String(challenge.companyId) !== String(company._id)) {
        throw (0, errorHandler_middleware_1.forbidden)('You can only manage submissions belonging to your own challenges');
    }
}
async function createSubmission(req, res) {
    if (!req.user || req.user.role !== 'innovator') {
        throw (0, errorHandler_middleware_1.forbidden)('Only innovators can submit solutions');
    }
    const payload = submission_validator_1.submissionSchema.parse(req.body);
    if (!mongoose_1.default.isValidObjectId(payload.challengeId)) {
        throw (0, errorHandler_middleware_1.validationError)('Invalid challenge ID');
    }
    const challenge = await Challenge_model_1.Challenge.findById(payload.challengeId).lean();
    if (!challenge || challenge.status !== 'active') {
        throw new errorHandler_middleware_1.AppError('Challenge is not accepting submissions', 400, 'CHALLENGE_INACTIVE');
    }
    if (new Date(challenge.deadline).getTime() < Date.now()) {
        throw new errorHandler_middleware_1.AppError('Challenge deadline has passed', 400, 'DEADLINE_PASSED');
    }
    if (challenge.maxParticipants > 0 && (challenge.submissionsCount ?? 0) >= challenge.maxParticipants) {
        throw new errorHandler_middleware_1.AppError('Challenge has reached maximum participants', 400, 'CHALLENGE_FULL');
    }
    const existing = await Submission_model_1.Submission.findOne({ challengeId: payload.challengeId, userId: req.user.userId }).lean();
    if (existing) {
        throw new errorHandler_middleware_1.AppError('You have already submitted a solution for this challenge', 409, 'DUPLICATE_SUBMISSION');
    }
    const files = req.files;
    let pdf;
    let video;
    let image;
    let code;
    if (files && !Array.isArray(files)) {
        const filesMap = files;
        pdf = filesMap.pdf?.[0];
        video = filesMap.video?.[0];
        image = filesMap.image?.[0];
        code = filesMap.code?.[0];
    }
    else if (Array.isArray(files)) {
        pdf = files.find((f) => f.mimetype === 'application/pdf');
        video = files.find((f) => f.mimetype.startsWith('video/'));
        image = files.find((f) => f.mimetype.startsWith('image/'));
        code = files.find((f) => f.originalname.toLowerCase().endsWith('.zip'));
    }
    if (pdf)
        assertFileSignature(pdf);
    if (video)
        assertFileSignature(video);
    if (image)
        assertFileSignature(image);
    if (code)
        assertFileSignature(code);
    const pdfUrl = pdf ? await (0, cloudinary_service_1.uploadPDF)(pdf.buffer, makeSafeUploadId(req.user.userId, pdf.originalname)) : undefined;
    const videoUrl = video ? await (0, cloudinary_service_1.uploadVideo)(video.buffer, makeSafeUploadId(req.user.userId, video.originalname)) : undefined;
    const imageUrl = image ? await (0, cloudinary_service_1.uploadImage)(image.buffer, makeSafeUploadId(req.user.userId, image.originalname)) : undefined;
    const codeUrl = code
        ? await (0, cloudinary_service_1.uploadFile)(code.buffer, {
            folder: 'open-innovation-marketplace/code',
            publicId: makeSafeUploadId(req.user.userId, code.originalname),
            resourceType: 'raw'
        })
        : undefined;
    const submission = await Submission_model_1.Submission.create({
        challengeId: payload.challengeId,
        userId: req.user.userId,
        title: payload.title,
        description: payload.description,
        problemUnderstanding: payload.problemUnderstanding || '',
        proposedSolution: payload.proposedSolution || '',
        solutionUrl: payload.solutionUrl || undefined,
        githubUrl: payload.githubUrl || undefined,
        sandboxUrl: payload.sandboxUrl || undefined,
        videoUrl: (videoUrl ?? payload.videoUrl) || undefined,
        pdfUrl: (pdfUrl ?? payload.pdfUrl) || undefined,
        files: [pdfUrl, videoUrl, imageUrl, codeUrl?.secure_url].filter((entry) => Boolean(entry)),
        techStack: payload.techStack,
        status: 'submitted',
        score: 0,
        aiScore: 0,
        aiFeedback: {
            summary: '',
            problemUnderstanding: '',
            technicalImplementation: '',
            codeQuality: 0,
            innovation: 0,
            plagiarismScore: 0,
            strengths: [],
            weaknesses: [],
            suggestions: [],
            isAdvisory: true
        }
    });
    await Challenge_model_1.Challenge.findByIdAndUpdate(payload.challengeId, {
        $inc: { submissionsCount: 1, currentParticipants: 1 }
    });
    // Notify the company OWNER's User._id (not Company._id)
    const company = await Company_model_1.Company.findById(challenge.companyId).select('userId').lean();
    if (company?.userId) {
        await (0, notification_service_1.createNotification)(String(company.userId), 'submission', {
            title: 'New submission received',
            body: `"${payload.title}" was submitted to "${challenge.title}".`,
            data: { submissionId: String(submission._id), challengeId: String(challenge._id) }
        }).catch(() => undefined);
    }
    // Emit real-time events to authorized organizer/reviewer room and anonymized counts room
    const io = req.app.get('io');
    if (io) {
        io.of('/submissions').to(`challenge:${challenge._id}:authorized`).emit('submission_received', {
            challengeId: String(challenge._id),
            submissionId: String(submission._id),
            title: submission.title,
            status: submission.status,
            timestamp: new Date().toISOString()
        });
        const countsAgg = await Submission_model_1.Submission.aggregate([
            { $match: { challengeId: challenge._id } },
            { $group: { _id: '$status', count: { $sum: 1 } } }
        ]).catch(() => []);
        const byStatus = {};
        for (const row of countsAgg)
            byStatus[String(row._id)] = row.count;
        io.of('/submissions').to(`challenge:${challenge._id}:counts`).emit('live-count-update', {
            challengeId: String(challenge._id),
            counts: {
                draft: byStatus.submitted ?? 0,
                inReview: byStatus.underReview ?? 0,
                prototypeTest: byStatus.shortlisted ?? 0,
                accepted: byStatus.winner ?? 0,
                rejected: byStatus.rejected ?? 0
            },
            timestamp: new Date().toISOString()
        });
    }
    // Only queue AI job if OpenAI is actually configured
    if (process.env.OPENAI_API_KEY?.trim()) {
        await aiProcessingQueue_1.aiProcessingQueue.add('analyze_submission', { submissionId: String(submission._id) }).catch(() => undefined);
    }
    res.status(201).json({ success: true, message: 'Submission created successfully', data: submission.toObject() });
}
async function getSubmissionById(req, res) {
    if (!req.user)
        throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
    if (!mongoose_1.default.isValidObjectId(req.params.id))
        throw (0, errorHandler_middleware_1.validationError)('Invalid submission ID');
    const submission = await Submission_model_1.Submission.findById(req.params.id)
        .populate('challengeId', 'title slug companyId assignedReviewers deadline status category prizes')
        .populate('userId', 'name avatar innovationScore')
        .lean();
    if (!submission)
        throw (0, errorHandler_middleware_1.notFound)('Submission not found');
    const ownerId = submission.userId?._id ?? submission.userId;
    const isOwner = String(ownerId) === req.user.userId;
    const isAdmin = req.user.role === 'admin';
    const challengeObj = submission.challengeId;
    const isAssignedReviewer = Array.isArray(challengeObj?.assignedReviewers)
        && challengeObj.assignedReviewers.some((id) => String(id) === req.user?.userId);
    let isChallengeCompany = false;
    if (!isOwner && !isAdmin && !isAssignedReviewer && req.user.role === 'company') {
        const company = await Company_model_1.Company.findOne({ userId: req.user.userId }).select('_id').lean();
        const challengeCompanyId = challengeObj?.companyId;
        isChallengeCompany = Boolean(company && challengeCompanyId && String(challengeCompanyId) === String(company._id));
    }
    if (!isOwner && !isAdmin && !isAssignedReviewer && !isChallengeCompany) {
        throw (0, errorHandler_middleware_1.forbidden)('You do not have permission to view this submission');
    }
    res.status(200).json({ success: true, message: 'Submission loaded', data: submission });
}
async function updateSubmission(req, res) {
    if (!req.user)
        throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
    if (!mongoose_1.default.isValidObjectId(req.params.id))
        throw (0, errorHandler_middleware_1.validationError)('Invalid submission ID');
    const submission = await Submission_model_1.Submission.findById(req.params.id);
    if (!submission)
        throw (0, errorHandler_middleware_1.notFound)('Submission not found');
    if (String(submission.userId) !== req.user.userId && req.user.role !== 'admin') {
        throw (0, errorHandler_middleware_1.forbidden)('You can only edit your own submissions');
    }
    if (submission.status === 'winner' || submission.status === 'rejected') {
        throw new errorHandler_middleware_1.AppError('Evaluated submissions can no longer be edited', 400, 'SUBMISSION_LOCKED');
    }
    const challenge = await Challenge_model_1.Challenge.findById(submission.challengeId).lean();
    if (!challenge || new Date(challenge.deadline).getTime() < Date.now()) {
        throw new errorHandler_middleware_1.AppError('Submission window has closed', 400, 'SUBMISSION_CLOSED');
    }
    const payload = submission_validator_1.updateSubmissionSchema.parse(req.body);
    const updateFields = {};
    if (payload.title !== undefined)
        updateFields.title = payload.title;
    if (payload.description !== undefined)
        updateFields.description = payload.description;
    if (payload.problemUnderstanding !== undefined)
        updateFields.problemUnderstanding = payload.problemUnderstanding;
    if (payload.proposedSolution !== undefined)
        updateFields.proposedSolution = payload.proposedSolution;
    if (payload.solutionUrl !== undefined)
        updateFields.solutionUrl = payload.solutionUrl;
    if (payload.githubUrl !== undefined)
        updateFields.githubUrl = payload.githubUrl;
    if (payload.videoUrl !== undefined)
        updateFields.videoUrl = payload.videoUrl;
    if (payload.pdfUrl !== undefined)
        updateFields.pdfUrl = payload.pdfUrl;
    if (payload.sandboxUrl !== undefined)
        updateFields.sandboxUrl = payload.sandboxUrl;
    if (payload.techStack !== undefined)
        updateFields.techStack = payload.techStack;
    // Handle newly uploaded files if present
    const files = req.files;
    if (files && !Array.isArray(files)) {
        const filesMap = files;
        const newFileUrls = [...(submission.files ?? [])];
        if (filesMap.pdf?.[0]) {
            assertFileSignature(filesMap.pdf[0]);
            const url = await (0, cloudinary_service_1.uploadPDF)(filesMap.pdf[0].buffer, makeSafeUploadId(req.user.userId, filesMap.pdf[0].originalname));
            updateFields.pdfUrl = url;
            newFileUrls.push(url);
        }
        if (filesMap.video?.[0]) {
            assertFileSignature(filesMap.video[0]);
            const url = await (0, cloudinary_service_1.uploadVideo)(filesMap.video[0].buffer, makeSafeUploadId(req.user.userId, filesMap.video[0].originalname));
            updateFields.videoUrl = url;
            newFileUrls.push(url);
        }
        if (filesMap.image?.[0]) {
            assertFileSignature(filesMap.image[0]);
            const url = await (0, cloudinary_service_1.uploadImage)(filesMap.image[0].buffer, makeSafeUploadId(req.user.userId, filesMap.image[0].originalname));
            newFileUrls.push(url);
        }
        if (filesMap.code?.[0]) {
            assertFileSignature(filesMap.code[0]);
            const uploaded = await (0, cloudinary_service_1.uploadFile)(filesMap.code[0].buffer, {
                folder: 'open-innovation-marketplace/code',
                publicId: makeSafeUploadId(req.user.userId, filesMap.code[0].originalname),
                resourceType: 'raw'
            });
            newFileUrls.push(uploaded.secure_url);
        }
        updateFields.files = newFileUrls;
    }
    submission.set(updateFields);
    await submission.save();
    res.status(200).json({ success: true, message: 'Submission updated', data: submission.toObject() });
}
async function reviewSubmission(req, res) {
    if (!mongoose_1.default.isValidObjectId(req.params.id))
        throw (0, errorHandler_middleware_1.validationError)('Invalid submission ID');
    const submission = await Submission_model_1.Submission.findById(req.params.id);
    if (!submission)
        throw (0, errorHandler_middleware_1.notFound)('Submission not found');
    await assertCompanyOwnsSubmissionChallenge(submission, req);
    const reviewNotes = typeof req.body?.reviewNotes === 'string' ? req.body.reviewNotes.trim().slice(0, 5000) : '';
    const score = req.body?.score !== undefined ? Number(req.body.score) : undefined;
    if (score !== undefined && (!Number.isFinite(score) || score < 0 || score > 100)) {
        throw (0, errorHandler_middleware_1.validationError)('Score must be a number between 0 and 100');
    }
    submission.status = 'underReview';
    submission.reviewNotes = reviewNotes;
    if (score !== undefined)
        submission.score = score;
    await submission.save();
    await (0, notification_service_1.createNotification)(String(submission.userId), 'submission', {
        title: 'Submission under review',
        body: `Your submission "${submission.title}" is being reviewed.`
    }).catch(() => undefined);
    const io = req.app.get('io');
    io?.of('/submissions').to(`challenge:${submission.challengeId}:authorized`).emit('submission_updated', {
        submissionId: String(submission._id),
        status: submission.status,
        score: submission.score
    });
    res.status(200).json({ success: true, message: 'Submission marked under review', data: submission.toObject() });
}
async function shortlistSubmission(req, res) {
    if (!mongoose_1.default.isValidObjectId(req.params.id))
        throw (0, errorHandler_middleware_1.validationError)('Invalid submission ID');
    const submission = await Submission_model_1.Submission.findById(req.params.id);
    if (!submission)
        throw (0, errorHandler_middleware_1.notFound)('Submission not found');
    await assertCompanyOwnsSubmissionChallenge(submission, req);
    submission.status = 'shortlisted';
    if (typeof req.body?.reviewNotes === 'string') {
        submission.reviewNotes = req.body.reviewNotes.trim().slice(0, 5000);
    }
    await submission.save();
    await (0, notification_service_1.createNotification)(String(submission.userId), 'submission', {
        title: 'Submission shortlisted!',
        body: `Congratulations! Your submission "${submission.title}" has been shortlisted.`
    }).catch(() => undefined);
    const io = req.app.get('io');
    io?.of('/submissions').to(`challenge:${submission.challengeId}:authorized`).emit('submission_updated', {
        submissionId: String(submission._id),
        status: submission.status
    });
    res.status(200).json({ success: true, message: 'Submission shortlisted', data: submission.toObject() });
}
async function selectWinner(req, res) {
    if (!mongoose_1.default.isValidObjectId(req.params.id))
        throw (0, errorHandler_middleware_1.validationError)('Invalid submission ID');
    const submission = await Submission_model_1.Submission.findById(req.params.id);
    if (!submission)
        throw (0, errorHandler_middleware_1.notFound)('Submission not found');
    await assertCompanyOwnsSubmissionChallenge(submission, req);
    const wasAlreadyWinner = submission.status === 'winner';
    submission.status = 'winner';
    submission.rank = 1;
    if (typeof req.body?.reviewNotes === 'string') {
        submission.reviewNotes = req.body.reviewNotes.trim().slice(0, 5000);
    }
    await submission.save();
    if (!wasAlreadyWinner) {
        await Promise.all([
            InnovatorProfile_model_1.InnovatorProfile.findOneAndUpdate({ userId: submission.userId }, { $inc: { totalWins: 1 } }, { upsert: true }),
            User_model_1.User.findByIdAndUpdate(submission.userId, { $inc: { innovationScore: 100 } })
        ]);
    }
    await (0, notification_service_1.createNotification)(String(submission.userId), 'achievement', {
        title: 'Winner selected!',
        body: `Congratulations! Your submission "${submission.title}" won the challenge.`
    }).catch(() => undefined);
    const io = req.app.get('io');
    io?.of('/submissions').to(`challenge:${submission.challengeId}:authorized`).emit('submission_updated', {
        submissionId: String(submission._id),
        status: submission.status
    });
    res.status(200).json({ success: true, message: 'Winner selected', data: submission.toObject() });
}
async function getMySubmissions(req, res) {
    if (!req.user)
        throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
    const { page, limit, skip } = (0, security_utils_1.parsePagination)(req.query.page, req.query.limit, 20, 100);
    const [total, submissions] = await Promise.all([
        Submission_model_1.Submission.countDocuments({ userId: req.user.userId }),
        Submission_model_1.Submission.find({ userId: req.user.userId })
            .populate('challengeId', 'title slug category difficulty deadline status prizes companyId')
            .sort({ updatedAt: -1 })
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
async function getSubmissionsByChallenge(req, res) {
    const challengeId = String(req.params.challengeId ?? '');
    if (!mongoose_1.default.isValidObjectId(challengeId))
        throw (0, errorHandler_middleware_1.validationError)('Invalid challenge ID');
    const challenge = await Challenge_model_1.Challenge.findById(challengeId).select('companyId assignedReviewers').lean();
    if (!challenge)
        throw (0, errorHandler_middleware_1.notFound)('Challenge not found');
    // Determine whether caller is authorized to inspect private submission links/scores
    let isOrganizerOrAdmin = req.user?.role === 'admin';
    const isAssignedReviewer = Boolean(req.user && Array.isArray(challenge.assignedReviewers)
        && challenge.assignedReviewers.some((id) => String(id) === req.user?.userId));
    if (!isOrganizerOrAdmin && req.user?.role === 'company') {
        const company = await Company_model_1.Company.findOne({ userId: req.user.userId }).select('_id').lean();
        isOrganizerOrAdmin = Boolean(company && String(challenge.companyId) === String(company._id));
    }
    const canViewAll = isOrganizerOrAdmin || isAssignedReviewer;
    const { page, limit, skip } = (0, security_utils_1.parsePagination)(req.query.page, req.query.limit, 10, 50);
    const allowedStatuses = new Set(['submitted', 'underReview', 'shortlisted', 'winner', 'rejected']);
    const statusList = String(req.query.status ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter((s) => allowedStatuses.has(s));
    const query = { challengeId };
    if (statusList.length > 0)
        query.status = { $in: statusList };
    const [rawSubmissions, total] = await Promise.all([
        Submission_model_1.Submission.find(query)
            .select('_id title status userId challengeId updatedAt score aiScore githubUrl solutionUrl')
            .skip(skip)
            .limit(limit)
            .sort({ updatedAt: -1 })
            .populate('userId', 'name avatar')
            .lean(),
        Submission_model_1.Submission.countDocuments(query)
    ]);
    const submissions = rawSubmissions.map((sub) => {
        const ownerId = String(sub.userId?._id ?? sub.userId ?? '');
        const isOwn = Boolean(req.user && ownerId === req.user.userId);
        const canViewPrivate = canViewAll || isOwn;
        if (canViewPrivate) {
            return { ...sub, isOwnSubmission: isOwn };
        }
        // Redact private URLs and scores for unauthorized/unauthenticated viewers
        return {
            _id: sub._id,
            title: sub.status === 'winner' ? sub.title : 'Private Submission',
            status: sub.status,
            challengeId: sub.challengeId,
            updatedAt: sub.updatedAt,
            userId: { name: sub.status === 'winner' ? sub.userId?.name : 'Participant', avatar: '' },
            isOwnSubmission: false
        };
    });
    res.status(200).json({
        success: true,
        message: 'Submissions loaded',
        data: {
            submissions,
            pagination: { page, limit, total, pages: Math.ceil(total / limit) }
        }
    });
}
async function getLiveSubmissionStats(req, res) {
    const challengeId = String(req.params.challengeId ?? '');
    if (!mongoose_1.default.isValidObjectId(challengeId))
        throw (0, errorHandler_middleware_1.validationError)('Invalid challenge ID');
    const counts = await Submission_model_1.Submission.aggregate([
        { $match: { challengeId: new mongoose_1.default.Types.ObjectId(challengeId) } },
        { $group: { _id: '$status', count: { $sum: 1 } } }
    ]);
    const map = {};
    let totalSubmissions = 0;
    for (const row of counts) {
        map[String(row._id)] = row.count;
        totalSubmissions += row.count;
    }
    res.status(200).json({
        success: true,
        message: 'Live stats loaded',
        data: {
            challengeId,
            totalSubmissions,
            byStatus: {
                draft: map.submitted ?? 0,
                inReview: map.underReview ?? 0,
                prototypeTest: map.shortlisted ?? 0,
                accepted: map.winner ?? 0,
                rejected: map.rejected ?? 0
            },
            liveCount: (map.submitted ?? 0) + (map.underReview ?? 0),
            timestamp: new Date()
        }
    });
}
