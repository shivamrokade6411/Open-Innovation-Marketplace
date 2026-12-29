/*
 * Purpose: Rubrics-based submission review model with Phase 1 weights (20/25/20/15/20)
 * and immutable evaluation history snapshots.
 */

import mongoose, { Schema } from 'mongoose';

const reviewSnapshotSchema = new Schema(
  {
    scoreProblemUnderstanding: { type: Number, min: 0, max: 100 },
    scoreTechnical: { type: Number, min: 0, max: 100 },
    scoreInnovation: { type: Number, min: 0, max: 100 },
    scoreUsabilityTesting: { type: Number, min: 0, max: 100 },
    scoreDocumentationDemo: { type: Number, min: 0, max: 100 },
    weightedScore: { type: Number, required: true },
    comments: { type: String, default: '' },
    evaluatedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const submissionReviewSchema = new Schema<any>(
  {
    submissionId: { type: Schema.Types.ObjectId, ref: 'Submission', required: true, index: true },
    judgeId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    // Phase 1 rubric criteria (20 / 25 / 20 / 15 / 20 = 100)
    scoreProblemUnderstanding: { type: Number, min: 0, max: 100 },
    scoreTechnical: { type: Number, required: true, min: 0, max: 100 },
    scoreInnovation: { type: Number, required: true, min: 0, max: 100 },
    scoreUsabilityTesting: { type: Number, min: 0, max: 100 },
    scoreDocumentationDemo: { type: Number, min: 0, max: 100 },
    // Legacy optional fields kept for backward compatibility with older records
    scoreImpact: { type: Number, min: 0, max: 100 },
    scoreFeasibility: { type: Number, min: 0, max: 100 },
    scorePresentation: { type: Number, min: 0, max: 100 },
    weightedScore: { type: Number, required: true, default: 0 },
    comments: { type: String, default: '' },
    history: { type: [reviewSnapshotSchema], default: [] }
  },
  { timestamps: true }
);

submissionReviewSchema.index({ submissionId: 1, judgeId: 1 }, { unique: true });

export const SubmissionReview: mongoose.Model<any> =
  mongoose.models.SubmissionReview || mongoose.model<any>('SubmissionReview', submissionReviewSchema);
