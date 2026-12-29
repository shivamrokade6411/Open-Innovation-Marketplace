/*
 * Purpose: Challenge validation schemas.
 */

import { z } from 'zod';
import { isHttpUrl } from '../utils/security.utils';

const safeUrl = z.string().trim().refine(isHttpUrl, 'URL must use http:// or https://');

export const evaluationCriterionSchema = z.object({
  name: z.string().trim().min(2).max(100),
  weight: z.number().min(0).max(100),
  description: z.string().trim().max(400).optional()
});

export const challengeSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  description: z.string().trim().min(20, 'Description must be at least 20 characters').max(10000),
  problemStatement: z.string().trim().min(20, 'Problem statement must be at least 20 characters').max(10000),
  expectedSolution: z.string().trim().max(5000).optional().default(''),
  expectedOutcome: z.string().trim().max(5000).optional().default(''),
  eligibility: z.string().trim().max(1000).optional().default('Open to students from any college or university.'),
  participationType: z.enum(['individual', 'team', 'both']).optional().default('both'),
  evaluationCriteria: z.array(evaluationCriterionSchema).max(10).optional(),
  techStack: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  category: z.string().trim().min(2).max(60),
  difficulty: z.enum(['easy', 'medium', 'hard', 'expert']),
  industry: z.string().trim().max(80).optional().default('Other'),
  prizes: z
    .object({
      first: z.number().nonnegative().optional(),
      second: z.number().nonnegative().optional(),
      third: z.number().nonnegative().optional(),
      total: z.number().nonnegative().optional()
    })
    .default({ first: 0, second: 0, third: 0, total: 0 }),
  deadline: z.string().refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid deadline date'),
  startDate: z.string().refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid start date'),
  status: z.enum(['draft', 'active', 'review', 'completed', 'cancelled']).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  requirements: z.array(z.string().trim().min(1).max(500)).max(30).default([]),
  maxParticipants: z.number().int().nonnegative().max(100000).optional(),
  maxTeamSize: z.number().int().min(1).max(20).optional(),
  isRemote: z.boolean().optional(),
  attachments: z.array(safeUrl).max(10).default([])
});

export const updateChallengeSchema = challengeSchema.partial();

export const assignReviewersSchema = z.object({
  reviewerEmails: z.array(z.string().trim().email().toLowerCase()).max(20)
});
