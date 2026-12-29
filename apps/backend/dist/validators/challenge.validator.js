"use strict";
/*
 * Purpose: Challenge validation schemas.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.assignReviewersSchema = exports.updateChallengeSchema = exports.challengeSchema = exports.evaluationCriterionSchema = void 0;
const zod_1 = require("zod");
const security_utils_1 = require("../utils/security.utils");
const safeUrl = zod_1.z.string().trim().refine(security_utils_1.isHttpUrl, 'URL must use http:// or https://');
exports.evaluationCriterionSchema = zod_1.z.object({
    name: zod_1.z.string().trim().min(2).max(100),
    weight: zod_1.z.number().min(0).max(100),
    description: zod_1.z.string().trim().max(400).optional()
});
exports.challengeSchema = zod_1.z.object({
    title: zod_1.z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
    description: zod_1.z.string().trim().min(20, 'Description must be at least 20 characters').max(10000),
    problemStatement: zod_1.z.string().trim().min(20, 'Problem statement must be at least 20 characters').max(10000),
    expectedSolution: zod_1.z.string().trim().max(5000).optional().default(''),
    expectedOutcome: zod_1.z.string().trim().max(5000).optional().default(''),
    eligibility: zod_1.z.string().trim().max(1000).optional().default('Open to students from any college or university.'),
    participationType: zod_1.z.enum(['individual', 'team', 'both']).optional().default('both'),
    evaluationCriteria: zod_1.z.array(exports.evaluationCriterionSchema).max(10).optional(),
    techStack: zod_1.z.array(zod_1.z.string().trim().min(1).max(60)).max(30).default([]),
    category: zod_1.z.string().trim().min(2).max(60),
    difficulty: zod_1.z.enum(['easy', 'medium', 'hard', 'expert']),
    industry: zod_1.z.string().trim().max(80).optional().default('Other'),
    prizes: zod_1.z
        .object({
        first: zod_1.z.number().nonnegative().optional(),
        second: zod_1.z.number().nonnegative().optional(),
        third: zod_1.z.number().nonnegative().optional(),
        total: zod_1.z.number().nonnegative().optional()
    })
        .default({ first: 0, second: 0, third: 0, total: 0 }),
    deadline: zod_1.z.string().refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid deadline date'),
    startDate: zod_1.z.string().refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid start date'),
    status: zod_1.z.enum(['draft', 'active', 'review', 'completed', 'cancelled']).optional(),
    tags: zod_1.z.array(zod_1.z.string().trim().min(1).max(40)).max(20).default([]),
    requirements: zod_1.z.array(zod_1.z.string().trim().min(1).max(500)).max(30).default([]),
    maxParticipants: zod_1.z.number().int().nonnegative().max(100000).optional(),
    maxTeamSize: zod_1.z.number().int().min(1).max(20).optional(),
    isRemote: zod_1.z.boolean().optional(),
    attachments: zod_1.z.array(safeUrl).max(10).default([])
});
exports.updateChallengeSchema = exports.challengeSchema.partial();
exports.assignReviewersSchema = zod_1.z.object({
    reviewerEmails: zod_1.z.array(zod_1.z.string().trim().email().toLowerCase()).max(20)
});
