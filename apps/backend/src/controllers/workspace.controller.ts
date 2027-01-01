/*
 * Purpose: Workspace and submission collaboration controller with strict membership/ownership checks.
 */

import crypto from 'crypto';
import path from 'path';
import mongoose from 'mongoose';
import type { Request, Response } from 'express';
import { Submission } from '../models/Submission.model';
import { Challenge } from '../models/Challenge.model';
import { Company } from '../models/Company.model';
import { Team } from '../models/Team.model';
import { WorkspaceTask } from '../models/WorkspaceTask.model';
import { WorkspaceComment } from '../models/WorkspaceComment.model';
import { SubmissionVersion } from '../models/SubmissionVersion.model';
import { WorkspaceActivity } from '../models/WorkspaceActivity.model';
import { AppError, forbidden, notFound, unauthorized, validationError } from '../middleware/errorHandler.middleware';
import { uploadPDF, uploadVideo, uploadImage, uploadFile } from '../services/cloudinary.service';
import { hasValidFileSignature } from '../utils/security.utils';

const ALLOWED_TASK_STATUSES = ['todo', 'in-progress', 'done'];

function makeSafeUploadId(userId: string, originalName: string): string {
  const base = path.basename(originalName, path.extname(originalName)).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'file';
  return `${userId}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${base}`;
}

async function authorizeWorkspaceAccess(submissionId: string, req: Request) {
  if (!req.user) throw unauthorized('Authentication required');
  if (!mongoose.isValidObjectId(submissionId)) throw validationError('Invalid submission ID');

  const submission = await Submission.findById(submissionId);
  if (!submission) throw notFound('Workspace not found');

  const team = await Team.findOne({ submissionId, status: { $ne: 'disbanded' } })
    .populate('members.userId', 'name avatar')
    .lean();

  const isSubmitter = String(submission.userId) === req.user.userId;
  const isTeamMember = Boolean(
    team?.members?.some((m: any) => String(m.userId?._id ?? m.userId) === req.user?.userId)
  );
  const isAdmin = req.user.role === 'admin';

  const challenge = (await Challenge.findById(submission.challengeId)
    .select('companyId assignedReviewers')
    .lean()) as any;
  const isAssignedReviewer = Boolean(
    Array.isArray(challenge?.assignedReviewers) &&
      challenge.assignedReviewers.some((id: any) => String(id) === req.user?.userId)
  );
  let isChallengeCompany = false;
  if (!isSubmitter && !isTeamMember && !isAdmin && !isAssignedReviewer && req.user.role === 'company') {
    const company = await Company.findOne({ userId: req.user.userId }).select('_id').lean();
    isChallengeCompany = Boolean(challenge && company && String(challenge.companyId) === String(company._id));
  }

  if (!isSubmitter && !isTeamMember && !isAdmin && !isAssignedReviewer && !isChallengeCompany) {
    throw forbidden('You do not have access to this workspace');
  }

  return { submission, team, canEdit: isSubmitter || isTeamMember || isAdmin };
}

export async function getWorkspaceDetails(req: Request, res: Response): Promise<void> {
  const { submissionId } = req.params;
  const { submission, team } = await authorizeWorkspaceAccess(submissionId, req);

  const [tasks, comments, versions, activities] = await Promise.all([
    WorkspaceTask.find({ submissionId }).populate('assigneeId', 'name avatar').lean(),
    WorkspaceComment.find({ submissionId }).populate('userId', 'name avatar').sort({ createdAt: -1 }).lean(),
    SubmissionVersion.find({ submissionId }).sort({ version: -1 }).lean(),
    WorkspaceActivity.find({ submissionId }).populate('userId', 'name avatar').sort({ createdAt: -1 }).limit(50).lean()
  ]);

  res.status(200).json({
    success: true,
    message: 'Workspace details loaded',
    data: { submission, team, tasks, comments, versions, activities }
  });
}

export async function createTask(req: Request, res: Response): Promise<void> {
  const { submissionId } = req.params;
  const { canEdit } = await authorizeWorkspaceAccess(submissionId, req);
  if (!canEdit) throw forbidden('Only team members or submission owners can create tasks');

  const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const assigneeId = req.body?.assigneeId && mongoose.isValidObjectId(req.body.assigneeId) ? req.body.assigneeId : null;

  if (!title || title.length > 200) {
    throw validationError('Task title is required (max 200 characters)');
  }

  const task = await WorkspaceTask.create({
    submissionId,
    title,
    description,
    status: 'todo',
    assigneeId
  });

  await WorkspaceActivity.create({
    submissionId,
    userId: req.user!.userId,
    action: 'task_created',
    description: `created task "${title}"`
  });

  const populatedTask = await task.populate('assigneeId', 'name avatar');
  res.status(201).json({ success: true, message: 'Task created', data: populatedTask });
}

export async function updateTask(req: Request, res: Response): Promise<void> {
  const { taskId } = req.params;
  if (!mongoose.isValidObjectId(taskId)) throw validationError('Invalid task ID');

  const task = await WorkspaceTask.findById(taskId);
  if (!task) throw notFound('Task not found');

  const { canEdit } = await authorizeWorkspaceAccess(String(task.submissionId), req);
  if (!canEdit) throw forbidden('Only team members or submission owners can update tasks');

  const { title, description, status, assigneeId } = req.body ?? {};
  if (title !== undefined) {
    if (typeof title !== 'string' || !title.trim()) throw validationError('Invalid task title');
    task.title = title.trim().slice(0, 200);
  }
  if (description !== undefined && typeof description === 'string') {
    task.description = description.trim().slice(0, 2000);
  }
  if (status !== undefined) {
    if (!ALLOWED_TASK_STATUSES.includes(status)) {
      throw validationError(`Status must be one of: ${ALLOWED_TASK_STATUSES.join(', ')}`);
    }
    task.status = status;
  }
  if (assigneeId !== undefined) {
    task.assigneeId = assigneeId && mongoose.isValidObjectId(assigneeId) ? assigneeId : null;
  }

  await task.save();

  await WorkspaceActivity.create({
    submissionId: task.submissionId,
    userId: req.user!.userId,
    action: 'task_updated',
    description: `updated task "${task.title}"${status ? ` to ${status}` : ''}`
  });

  const populatedTask = await task.populate('assigneeId', 'name avatar');
  res.status(200).json({ success: true, message: 'Task updated', data: populatedTask });
}

export async function deleteTask(req: Request, res: Response): Promise<void> {
  const { taskId } = req.params;
  if (!mongoose.isValidObjectId(taskId)) throw validationError('Invalid task ID');

  const task = await WorkspaceTask.findById(taskId);
  if (!task) throw notFound('Task not found');

  const { canEdit } = await authorizeWorkspaceAccess(String(task.submissionId), req);
  if (!canEdit) throw forbidden('Only team members or submission owners can delete tasks');

  const title = task.title;
  const submissionId = task.submissionId;
  await WorkspaceTask.findByIdAndDelete(taskId);

  await WorkspaceActivity.create({
    submissionId,
    userId: req.user!.userId,
    action: 'task_deleted',
    description: `deleted task "${title}"`
  });

  res.status(200).json({ success: true, message: 'Task deleted successfully', data: null });
}

export async function createComment(req: Request, res: Response): Promise<void> {
  const { submissionId } = req.params;
  await authorizeWorkspaceAccess(submissionId, req);

  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  if (!content || content.length > 5000) {
    throw validationError('Comment content is required (max 5000 characters)');
  }
  const attachments = Array.isArray(req.body?.attachments)
    ? req.body.attachments.filter((a: unknown): a is string => typeof a === 'string').slice(0, 10)
    : [];
  const parentCommentId =
    req.body?.parentCommentId && mongoose.isValidObjectId(req.body.parentCommentId) ? req.body.parentCommentId : null;

  const comment = await WorkspaceComment.create({
    submissionId,
    userId: req.user!.userId,
    content,
    attachments,
    parentCommentId
  });

  await WorkspaceActivity.create({
    submissionId,
    userId: req.user!.userId,
    action: 'comment_added',
    description: 'added a comment'
  });

  const populatedComment = await comment.populate('userId', 'name avatar');

  const io = req.app.get('io');
  io?.of('/chat').to(`workspace:${submissionId}`).emit('workspace_comment', populatedComment);

  res.status(201).json({ success: true, message: 'Comment posted', data: populatedComment });
}

export async function createVersion(req: Request, res: Response): Promise<void> {
  const { submissionId } = req.params;
  const { submission, canEdit } = await authorizeWorkspaceAccess(submissionId, req);
  if (!canEdit || req.user!.role === 'company') {
    throw forbidden('Only submission owners or team members can publish versions');
  }

  const challenge = await Challenge.findById(submission.challengeId).select('deadline').lean();
  if (!challenge || new Date(challenge.deadline).getTime() < Date.now()) {
    throw new AppError('Challenge deadline has passed; new versions cannot be published', 400, 'DEADLINE_PASSED');
  }

  const { title, description, solutionUrl, githubUrl, changeSummary } = req.body ?? {};
  const lastVersion = await SubmissionVersion.findOne({ submissionId }).sort({ version: -1 }).select('version').lean() as any;
  const archiveVersionNumber = (lastVersion?.version ?? 0) + 1;

  await SubmissionVersion.create({
    submissionId,
    version: archiveVersionNumber,
    title: submission.title,
    description: submission.description,
    solutionUrl: submission.solutionUrl || '',
    githubUrl: submission.githubUrl || '',
    videoUrl: submission.videoUrl || '',
    pdfUrl: submission.pdfUrl || '',
    files: submission.files || [],
    changeSummary: typeof changeSummary === 'string' && changeSummary.trim()
      ? changeSummary.trim().slice(0, 500)
      : `Archived version ${archiveVersionNumber}`
  });

  const files = req.files;
  let pdfUrl: string | undefined;
  let videoUrl: string | undefined;
  let imageUrl: string | undefined;
  let codeUrl: string | undefined;

  if (files && !Array.isArray(files)) {
    const filesMap = files as { [fieldname: string]: Express.Multer.File[] };
    if (filesMap.pdf?.[0]) {
      if (!hasValidFileSignature(filesMap.pdf[0].buffer, filesMap.pdf[0].mimetype)) {
        throw validationError('PDF file contents do not match declared MIME type');
      }
      pdfUrl = await uploadPDF(filesMap.pdf[0].buffer, makeSafeUploadId(req.user!.userId, filesMap.pdf[0].originalname));
    }
    if (filesMap.video?.[0]) {
      if (!hasValidFileSignature(filesMap.video[0].buffer, filesMap.video[0].mimetype)) {
        throw validationError('Video file contents do not match declared MIME type');
      }
      videoUrl = await uploadVideo(filesMap.video[0].buffer, makeSafeUploadId(req.user!.userId, filesMap.video[0].originalname));
    }
    if (filesMap.image?.[0]) {
      if (!hasValidFileSignature(filesMap.image[0].buffer, filesMap.image[0].mimetype)) {
        throw validationError('Image file contents do not match declared MIME type');
      }
      imageUrl = await uploadImage(filesMap.image[0].buffer, makeSafeUploadId(req.user!.userId, filesMap.image[0].originalname));
    }
    if (filesMap.code?.[0]) {
      if (!hasValidFileSignature(filesMap.code[0].buffer, filesMap.code[0].mimetype)) {
        throw validationError('ZIP archive contents do not match declared MIME type');
      }
      const uploaded = await uploadFile(filesMap.code[0].buffer, {
        folder: 'open-innovation-marketplace/code',
        publicId: makeSafeUploadId(req.user!.userId, filesMap.code[0].originalname),
        resourceType: 'raw'
      });
      codeUrl = uploaded.secure_url;
    }
  }

  const newUploadedFiles = [pdfUrl, videoUrl, imageUrl, codeUrl].filter((e): e is string => Boolean(e));
  if (typeof title === 'string' && title.trim()) submission.title = title.trim().slice(0, 200);
  if (typeof description === 'string' && description.trim()) submission.description = description.trim().slice(0, 10000);
  if (typeof solutionUrl === 'string') submission.solutionUrl = solutionUrl.trim();
  if (typeof githubUrl === 'string') submission.githubUrl = githubUrl.trim();
  if (videoUrl) submission.videoUrl = videoUrl;
  if (pdfUrl) submission.pdfUrl = pdfUrl;
  if (newUploadedFiles.length > 0) submission.files = newUploadedFiles;

  await submission.save();

  await WorkspaceActivity.create({
    submissionId,
    userId: req.user!.userId,
    action: 'version_created',
    description: `released version #${archiveVersionNumber + 1}`
  });

  res.status(200).json({ success: true, message: `Version #${archiveVersionNumber + 1} created`, data: submission });
}
