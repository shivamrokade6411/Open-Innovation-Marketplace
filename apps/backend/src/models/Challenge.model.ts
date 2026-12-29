/*
 * Purpose: Challenge persistence model supporting Phase 1 technical marketplace and assigned reviewers.
 */

import mongoose, { Schema } from 'mongoose';
import type { IChallenge } from '@oim/shared';

const evaluationCriterionSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    weight: { type: Number, required: true, min: 0, max: 100 },
    description: { type: String, default: '' }
  },
  { _id: false }
);

const challengeSchema = new Schema<any>(
  {
    companyId: { type: Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    slug: { type: String, unique: true, sparse: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    problemStatement: { type: String, required: true },
    expectedSolution: { type: String, default: '' },
    expectedOutcome: { type: String, default: '' },
    eligibility: { type: String, default: 'Open to students from any college or university.' },
    participationType: { type: String, enum: ['individual', 'team', 'both'], default: 'both' },
    evaluationCriteria: {
      type: [evaluationCriterionSchema],
      default: [
        { name: 'Problem Understanding', weight: 20, description: 'Clarity and depth of problem analysis' },
        { name: 'Technical Implementation', weight: 25, description: 'Code quality, architecture, and functionality' },
        { name: 'Innovation', weight: 20, description: 'Originality and creative problem solving' },
        { name: 'Usability and Testing', weight: 15, description: 'User experience, reliability, and tests' },
        { name: 'Documentation and Demo', weight: 20, description: 'README, setup clarity, and live/video demo' }
      ]
    },
    assignedReviewers: { type: [{ type: Schema.Types.ObjectId, ref: 'User' }], default: [], index: true },
    techStack: { type: [String], default: [] },
    category: { type: String, required: true, index: true },
    difficulty: { type: String, enum: ['easy', 'medium', 'hard', 'expert'], required: true, index: true },
    prizes: {
      first: { type: Number, default: 0 },
      second: { type: Number, default: 0 },
      third: { type: Number, default: 0 },
      total: { type: Number, default: 0 }
    },
    deadline: { type: Date, required: true },
    startDate: { type: Date, required: true },
    status: { type: String, enum: ['draft', 'active', 'review', 'completed', 'cancelled'], default: 'draft', index: true },
    tags: { type: [String], default: [] },
    requirements: { type: [String], default: [] },
    maxParticipants: { type: Number, default: 0 },
    currentParticipants: { type: Number, default: 0 },
    maxTeamSize: { type: Number, default: 5 },
    industry: { type: String, default: 'Other', index: true },
    submissionsCount: { type: Number, default: 0, index: true },
    views: { type: Number, default: 0 },
    isRemote: { type: Boolean, default: true },
    attachments: { type: [String], default: [] },
    aiSummary: { type: String }
  },
  { timestamps: true }
);

challengeSchema.index({ title: 'text', description: 'text', tags: 'text' });
challengeSchema.index({ status: 1, deadline: 1 });
challengeSchema.index({ category: 1, difficulty: 1 });

export const Challenge: mongoose.Model<IChallenge> =
  mongoose.models.Challenge || mongoose.model<IChallenge>('Challenge', challengeSchema);
