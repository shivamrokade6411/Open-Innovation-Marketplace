/*
 * Purpose: Index creation script covering all MongoDB models.
 */

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

import { User } from '../models/User.model';
import { InnovatorProfile } from '../models/InnovatorProfile.model';
import { Company } from '../models/Company.model';
import { Challenge } from '../models/Challenge.model';
import { Submission } from '../models/Submission.model';
import { SubmissionReview } from '../models/SubmissionReview.model';
import { SubmissionAuditLog } from '../models/SubmissionAuditLog.model';
import { SubmissionVersion } from '../models/SubmissionVersion.model';
import { SustainabilityEvaluation } from '../models/SustainabilityEvaluation.model';
import { SavedChallenge } from '../models/SavedChallenge.model';
import { Conversation, Message } from '../models/Message.model';
import { Notification } from '../models/Notification.model';
import { Payment } from '../models/Payment.model';
import { Team } from '../models/Team.model';
import { TeamInvitation } from '../models/TeamInvitation.model';
import { Certificate } from '../models/Certificate.model';
import { BlogPost } from '../models/BlogPost.model';
import { Feedback } from '../models/Feedback.model';
import { GradingResult } from '../models/GradingResult.model';
import { HiringPipeline } from '../models/HiringPipeline.model';
import { WorkspaceActivity } from '../models/WorkspaceActivity.model';
import { WorkspaceComment } from '../models/WorkspaceComment.model';
import { WorkspaceTask } from '../models/WorkspaceTask.model';
import { connectDatabase } from '../config/database';

async function createIndexes() {
  try {
    console.log('Connecting to database to sync indexes...');
    await connectDatabase();

    const models = [
      { name: 'User', model: User },
      { name: 'InnovatorProfile', model: InnovatorProfile },
      { name: 'Company', model: Company },
      { name: 'Challenge', model: Challenge },
      { name: 'Submission', model: Submission },
      { name: 'SubmissionReview', model: SubmissionReview },
      { name: 'SubmissionAuditLog', model: SubmissionAuditLog },
      { name: 'SubmissionVersion', model: SubmissionVersion },
      { name: 'SustainabilityEvaluation', model: SustainabilityEvaluation },
      { name: 'SavedChallenge', model: SavedChallenge },
      { name: 'Conversation', model: Conversation },
      { name: 'Message', model: Message },
      { name: 'Notification', model: Notification },
      { name: 'Payment', model: Payment },
      { name: 'Team', model: Team },
      { name: 'TeamInvitation', model: TeamInvitation },
      { name: 'Certificate', model: Certificate },
      { name: 'BlogPost', model: BlogPost },
      { name: 'Feedback', model: Feedback },
      { name: 'GradingResult', model: GradingResult },
      { name: 'HiringPipeline', model: HiringPipeline },
      { name: 'WorkspaceActivity', model: WorkspaceActivity },
      { name: 'WorkspaceComment', model: WorkspaceComment },
      { name: 'WorkspaceTask', model: WorkspaceTask }
    ];

    for (const m of models) {
      await m.model.createIndexes();
      console.log(`Indexes synced for ${m.name}`);
    }

    console.log('All indexes created successfully.');
  } catch (error) {
    console.error('Error creating indexes:', error);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
}

void createIndexes();
