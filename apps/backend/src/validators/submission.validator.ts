/*
 * Purpose: Submission validation schemas.
 */

import { z } from 'zod';
import { isHttpUrl } from '../utils/security.utils';

const safeUrl = z.string().trim().refine(isHttpUrl, 'URL must use http:// or https://').optional().or(z.literal(''));

const stringArrayFromForm = z.preprocess((value) => {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        return Array.isArray(parsed) ? parsed : [trimmed];
      } catch {
        return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
      }
    }
    return trimmed.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}, z.array(z.string().trim().min(1).max(60)).max(30));

export const submissionSchema = z.object({
  challengeId: z.string().trim().min(1, 'Challenge ID is required'),
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().trim().min(20, 'Description must be at least 20 characters').max(10000),
  problemUnderstanding: z.string().trim().max(5000).optional().default(''),
  proposedSolution: z.string().trim().max(5000).optional().default(''),
  solutionUrl: safeUrl,
  githubUrl: safeUrl,
  videoUrl: safeUrl,
  pdfUrl: safeUrl,
  sandboxUrl: safeUrl,
  techStack: stringArrayFromForm.default([])
});

export const updateSubmissionSchema = submissionSchema.omit({ challengeId: true }).partial();
