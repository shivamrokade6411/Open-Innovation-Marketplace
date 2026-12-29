"use strict";
/*
 * Purpose: Index creation script covering all MongoDB models.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const mongoose_1 = __importDefault(require("mongoose"));
const dotenv_1 = __importDefault(require("dotenv"));
const path_1 = __importDefault(require("path"));
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../../.env') });
dotenv_1.default.config({ path: path_1.default.resolve(__dirname, '../../../../.env') });
const User_model_1 = require("../models/User.model");
const InnovatorProfile_model_1 = require("../models/InnovatorProfile.model");
const Company_model_1 = require("../models/Company.model");
const Challenge_model_1 = require("../models/Challenge.model");
const Submission_model_1 = require("../models/Submission.model");
const SubmissionReview_model_1 = require("../models/SubmissionReview.model");
const SubmissionAuditLog_model_1 = require("../models/SubmissionAuditLog.model");
const SubmissionVersion_model_1 = require("../models/SubmissionVersion.model");
const SustainabilityEvaluation_model_1 = require("../models/SustainabilityEvaluation.model");
const SavedChallenge_model_1 = require("../models/SavedChallenge.model");
const Message_model_1 = require("../models/Message.model");
const Notification_model_1 = require("../models/Notification.model");
const Payment_model_1 = require("../models/Payment.model");
const Team_model_1 = require("../models/Team.model");
const TeamInvitation_model_1 = require("../models/TeamInvitation.model");
const Certificate_model_1 = require("../models/Certificate.model");
const BlogPost_model_1 = require("../models/BlogPost.model");
const Feedback_model_1 = require("../models/Feedback.model");
const GradingResult_model_1 = require("../models/GradingResult.model");
const HiringPipeline_model_1 = require("../models/HiringPipeline.model");
const WorkspaceActivity_model_1 = require("../models/WorkspaceActivity.model");
const WorkspaceComment_model_1 = require("../models/WorkspaceComment.model");
const WorkspaceTask_model_1 = require("../models/WorkspaceTask.model");
const database_1 = require("../config/database");
async function createIndexes() {
    try {
        console.log('Connecting to database to sync indexes...');
        await (0, database_1.connectDatabase)();
        const models = [
            { name: 'User', model: User_model_1.User },
            { name: 'InnovatorProfile', model: InnovatorProfile_model_1.InnovatorProfile },
            { name: 'Company', model: Company_model_1.Company },
            { name: 'Challenge', model: Challenge_model_1.Challenge },
            { name: 'Submission', model: Submission_model_1.Submission },
            { name: 'SubmissionReview', model: SubmissionReview_model_1.SubmissionReview },
            { name: 'SubmissionAuditLog', model: SubmissionAuditLog_model_1.SubmissionAuditLog },
            { name: 'SubmissionVersion', model: SubmissionVersion_model_1.SubmissionVersion },
            { name: 'SustainabilityEvaluation', model: SustainabilityEvaluation_model_1.SustainabilityEvaluation },
            { name: 'SavedChallenge', model: SavedChallenge_model_1.SavedChallenge },
            { name: 'Conversation', model: Message_model_1.Conversation },
            { name: 'Message', model: Message_model_1.Message },
            { name: 'Notification', model: Notification_model_1.Notification },
            { name: 'Payment', model: Payment_model_1.Payment },
            { name: 'Team', model: Team_model_1.Team },
            { name: 'TeamInvitation', model: TeamInvitation_model_1.TeamInvitation },
            { name: 'Certificate', model: Certificate_model_1.Certificate },
            { name: 'BlogPost', model: BlogPost_model_1.BlogPost },
            { name: 'Feedback', model: Feedback_model_1.Feedback },
            { name: 'GradingResult', model: GradingResult_model_1.GradingResult },
            { name: 'HiringPipeline', model: HiringPipeline_model_1.HiringPipeline },
            { name: 'WorkspaceActivity', model: WorkspaceActivity_model_1.WorkspaceActivity },
            { name: 'WorkspaceComment', model: WorkspaceComment_model_1.WorkspaceComment },
            { name: 'WorkspaceTask', model: WorkspaceTask_model_1.WorkspaceTask }
        ];
        for (const m of models) {
            await m.model.createIndexes();
            console.log(`Indexes synced for ${m.name}`);
        }
        console.log('All indexes created successfully.');
    }
    catch (error) {
        console.error('Error creating indexes:', error);
        process.exitCode = 1;
    }
    finally {
        await mongoose_1.default.connection.close();
    }
}
void createIndexes();
