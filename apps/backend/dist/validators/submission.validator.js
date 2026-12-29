"use strict";
/*
 * Purpose: Submission validation schemas.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateSubmissionSchema = exports.submissionSchema = void 0;
const zod_1 = require("zod");
const security_utils_1 = require("../utils/security.utils");
const safeUrl = zod_1.z.string().trim().refine(security_utils_1.isHttpUrl, 'URL must use http:// or https://').optional().or(zod_1.z.literal(''));
const stringArrayFromForm = zod_1.z.preprocess((value) => {
    if (Array.isArray(value))
        return value;
    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed)
            return [];
        if (trimmed.startsWith('[')) {
            try {
                const parsed = JSON.parse(trimmed);
                return Array.isArray(parsed) ? parsed : [trimmed];
            }
            catch {
                return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
            }
        }
        return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
    }
    return [];
}, zod_1.z.array(zod_1.z.string().trim().min(1).max(60)).max(30));
exports.submissionSchema = zod_1.z.object({
    challengeId: zod_1.z.string().trim().min(1, 'Challenge ID is required'),
    title: zod_1.z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
    description: zod_1.z.string().trim().min(20, 'Description must be at least 20 characters').max(10000),
    problemUnderstanding: zod_1.z.string().trim().max(5000).optional().default(''),
    proposedSolution: zod_1.z.string().trim().max(5000).optional().default(''),
    solutionUrl: safeUrl,
    githubUrl: safeUrl,
    videoUrl: safeUrl,
    pdfUrl: safeUrl,
    sandboxUrl: safeUrl,
    techStack: stringArrayFromForm.default([])
});
exports.updateSubmissionSchema = exports.submissionSchema.omit({ challengeId: true }).partial();
