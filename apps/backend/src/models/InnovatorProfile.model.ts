/*
 * Purpose: Innovator/Student profile persistence model with multi-college academic fields.
 */

import mongoose, { Schema } from 'mongoose';
import type { IInnovatorProfile } from '@oim/shared';

const innovatorProfileSchema = new Schema<any>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    bio: { type: String, default: '', trim: true, maxlength: 2000 },
    location: { type: String, default: '', trim: true, maxlength: 120 },
    college: { type: String, default: '', trim: true, maxlength: 200, index: true },
    degree: { type: String, default: '', trim: true, maxlength: 120 },
    branch: { type: String, default: '', trim: true, maxlength: 120 },
    graduationYear: { type: Number, min: 1990, max: 2035, default: undefined },
    skills: { type: [String], default: [], index: true },
    portfolioLinks: { type: [String], default: [] },
    totalWins: { type: Number, default: 0, min: 0, index: true }
  },
  { timestamps: true }
);

export const InnovatorProfile: mongoose.Model<IInnovatorProfile> =
  mongoose.models.InnovatorProfile || mongoose.model<IInnovatorProfile>('InnovatorProfile', innovatorProfileSchema);
