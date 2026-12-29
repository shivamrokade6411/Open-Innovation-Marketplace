"use strict";
/*
 * Purpose: Analytics aggregation controller using real MongoDB aggregation queries.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPlatformStats = getPlatformStats;
exports.getCompanyDashboardStats = getCompanyDashboardStats;
exports.getInnovatorStats = getInnovatorStats;
exports.getLeaderboard = getLeaderboard;
const mongoose_1 = __importDefault(require("mongoose"));
const User_model_1 = require("../models/User.model");
const Company_model_1 = require("../models/Company.model");
const Challenge_model_1 = require("../models/Challenge.model");
const Submission_model_1 = require("../models/Submission.model");
const InnovatorProfile_model_1 = require("../models/InnovatorProfile.model");
const Certificate_model_1 = require("../models/Certificate.model");
const errorHandler_middleware_1 = require("../middleware/errorHandler.middleware");
const security_utils_1 = require("../utils/security.utils");
/**
 * Get public platform statistics (non-sensitive aggregate counts only — no revenue).
 */
async function getPlatformStats(_req, res) {
    const [users, companies, challenges, activeChallenges, submissions] = await Promise.all([
        User_model_1.User.countDocuments({ isActive: true }),
        Company_model_1.Company.countDocuments({ verificationStatus: 'verified' }),
        Challenge_model_1.Challenge.countDocuments({ status: { $in: ['active', 'review', 'completed'] } }),
        Challenge_model_1.Challenge.countDocuments({ status: 'active' }),
        Submission_model_1.Submission.countDocuments()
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
async function getCompanyDashboardStats(req, res) {
    if (!req.user)
        throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
    const company = await Company_model_1.Company.findOne({ userId: req.user.userId }).lean();
    if (!company) {
        throw new errorHandler_middleware_1.AppError('Company profile not found', 404, 'COMPANY_NOT_FOUND');
    }
    const challenges = await Challenge_model_1.Challenge.find({ companyId: company._id }).select('_id status').lean();
    const challengeIds = challenges.map((c) => c._id);
    const [totalSubmissions, pendingReviews, shortlisted, winners] = await Promise.all([
        Submission_model_1.Submission.countDocuments({ challengeId: { $in: challengeIds } }),
        Submission_model_1.Submission.countDocuments({ challengeId: { $in: challengeIds }, status: { $in: ['submitted', 'underReview'] } }),
        Submission_model_1.Submission.countDocuments({ challengeId: { $in: challengeIds }, status: 'shortlisted' }),
        Submission_model_1.Submission.countDocuments({ challengeId: { $in: challengeIds }, status: 'winner' })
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
async function getInnovatorStats(req, res) {
    if (!req.user)
        throw (0, errorHandler_middleware_1.unauthorized)('Authentication required');
    const userId = new mongoose_1.default.Types.ObjectId(req.user.userId);
    const [statusCounts, user, certificatesCount, activeChallenges] = await Promise.all([
        Submission_model_1.Submission.aggregate([
            { $match: { userId } },
            { $group: { _id: '$status', count: { $sum: 1 } } }
        ]),
        User_model_1.User.findById(userId).select('innovationScore').lean(),
        Certificate_model_1.Certificate.countDocuments({ userId, isRevoked: false }),
        Challenge_model_1.Challenge.countDocuments({ status: 'active', deadline: { $gt: new Date() } })
    ]);
    const counts = {};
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
async function getLeaderboard(req, res) {
    const { page, limit, skip } = (0, security_utils_1.parsePagination)(req.query.page, req.query.limit, 20, 100);
    const category = String(req.query.category ?? 'contributors');
    if (category === 'teams') {
        const Team = mongoose_1.default.model('Team');
        const [teams, total] = await Promise.all([
            Team.find({ status: { $ne: 'disbanded' } }).skip(skip).limit(limit).lean(),
            Team.countDocuments({ status: { $ne: 'disbanded' } })
        ]);
        const teamChallengeCounts = await Submission_model_1.Submission.aggregate([
            { $match: { challengeId: { $in: teams.map((t) => t.challengeId).filter(Boolean) } } },
            { $group: { _id: '$challengeId', count: { $sum: 1 } } }
        ]);
        const challengeSubMap = new Map(teamChallengeCounts.map((r) => [String(r._id), r.count]));
        const data = teams.map((team, index) => ({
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
    const users = await User_model_1.User.find({ role: 'innovator', isActive: true })
        .select('name avatar innovationScore')
        .sort({ innovationScore: -1, createdAt: 1 })
        .skip(skip)
        .limit(limit)
        .lean();
    const total = await User_model_1.User.countDocuments({ role: 'innovator', isActive: true });
    const userIds = users.map((u) => u._id);
    const [profiles, subCounts] = await Promise.all([
        InnovatorProfile_model_1.InnovatorProfile.find({ userId: { $in: userIds } }).lean(),
        Submission_model_1.Submission.aggregate([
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
    const subMap = new Map(subCounts.map((s) => [String(s._id), s]));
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
