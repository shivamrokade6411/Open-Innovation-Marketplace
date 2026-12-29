/*
 * Purpose: Hiring and contract pipeline controller with strict ownership & status transition checks.
 */

import mongoose from 'mongoose';
import type { Request, Response } from 'express';
import { HiringPipeline } from '../models/HiringPipeline.model';
import { Submission } from '../models/Submission.model';
import { Company } from '../models/Company.model';
import { AppError, forbidden, notFound, unauthorized, validationError } from '../middleware/errorHandler.middleware';

const VALID_TYPES = ['internship', 'full_time', 'contract', 'freelance', 'trial'];
const COMPANY_ALLOWED_STATUSES = ['opportunity_created', 'interviewing', 'offer_sent', 'contracted', 'closed', 'withdrawn'];
const PARTICIPANT_ALLOWED_STATUSES = ['accepted', 'declined'];

export async function createOpportunity(req: Request, res: Response): Promise<void> {
  if (!req.user || req.user.role !== 'company') {
    throw forbidden('Only companies can initiate a hiring pipeline');
  }

  const { submissionId, title, type, salary, description } = req.body ?? {};
  if (!submissionId || !mongoose.isValidObjectId(submissionId) || !title || !type) {
    throw validationError('Valid submissionId, title, and type are required');
  }
  if (!VALID_TYPES.includes(String(type))) {
    throw validationError(`Invalid opportunity type. Allowed: ${VALID_TYPES.join(', ')}`);
  }

  const submission = await Submission.findById(submissionId).populate('challengeId');
  if (!submission) throw notFound('Submission not found');

  const challenge = submission.challengeId as any;
  const company = await Company.findOne({ userId: req.user.userId });
  if (!company || !challenge || String(challenge.companyId) !== String(company._id)) {
    throw forbidden('You are not authorized to create opportunities for this challenge');
  }

  const safeSalary = salary !== undefined && Number.isFinite(Number(salary)) && Number(salary) >= 0 ? Number(salary) : 0;

  const pipeline = await HiringPipeline.create({
    submissionId,
    companyId: company._id,
    participantId: submission.userId,
    title: String(title).trim().slice(0, 160),
    type: String(type),
    salary: safeSalary,
    description: typeof description === 'string' ? description.trim().slice(0, 3000) : '',
    status: 'opportunity_created',
    messages: []
  });

  res.status(201).json({ success: true, data: pipeline });
}

export async function updatePipelineStatus(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const { pipelineId } = req.params;
  if (!mongoose.isValidObjectId(pipelineId)) throw validationError('Invalid pipeline ID');

  const status = String(req.body?.status ?? '');
  const pipeline = await HiringPipeline.findById(pipelineId);
  if (!pipeline) throw notFound('Pipeline opportunity not found');

  const isParticipant = String(pipeline.participantId) === req.user.userId;
  const company = req.user.role === 'company' ? await Company.findOne({ userId: req.user.userId }) : null;
  const isCompany = Boolean(company && String(pipeline.companyId) === String(company._id));

  if (!isParticipant && !isCompany && req.user.role !== 'admin') {
    throw forbidden('You do not have permission to modify this pipeline');
  }

  if (isCompany || req.user.role === 'admin') {
    if (!COMPANY_ALLOWED_STATUSES.includes(status)) {
      throw validationError(`Invalid status. Allowed: ${COMPANY_ALLOWED_STATUSES.join(', ')}`);
    }
  } else if (isParticipant) {
    if (!PARTICIPANT_ALLOWED_STATUSES.includes(status) || pipeline.status !== 'offer_sent') {
      throw forbidden('Participants may only accept or decline an active offer');
    }
  }

  pipeline.status = status;
  await pipeline.save();

  res.status(200).json({ success: true, data: pipeline });
}

export async function sendPipelineMessage(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const { pipelineId } = req.params;
  if (!mongoose.isValidObjectId(pipelineId)) throw validationError('Invalid pipeline ID');

  const content = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
  if (!content || content.length > 3000) throw validationError('Message content is required (max 3000 chars)');

  const pipeline = await HiringPipeline.findById(pipelineId);
  if (!pipeline) throw notFound('Pipeline not found');

  const isParticipant = String(pipeline.participantId) === req.user.userId;
  const company = req.user.role === 'company' ? await Company.findOne({ userId: req.user.userId }) : null;
  const isCompany = Boolean(company && String(pipeline.companyId) === String(company._id));

  if (!isParticipant && !isCompany && req.user.role !== 'admin') {
    throw forbidden('You do not have access to this pipeline chat');
  }

  pipeline.messages.push({
    senderId: req.user.userId,
    content,
    sentAt: new Date()
  });
  await pipeline.save();

  res.status(200).json({ success: true, data: pipeline });
}

export async function getPipelineDetails(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');
  const { pipelineId } = req.params;
  if (!mongoose.isValidObjectId(pipelineId)) throw validationError('Invalid pipeline ID');

  const pipeline = await HiringPipeline.findById(pipelineId)
    .populate('participantId', 'name avatar')
    .populate('companyId', 'companyName logo');

  if (!pipeline) throw notFound('Pipeline details not found');

  const participantId = (pipeline.participantId as any)?._id ?? pipeline.participantId;
  const companyId = (pipeline.companyId as any)?._id ?? pipeline.companyId;
  const isParticipant = String(participantId) === req.user.userId;
  const company = req.user.role === 'company' ? await Company.findOne({ userId: req.user.userId }).select('_id').lean() : null;
  const isCompany = Boolean(company && String(companyId) === String(company._id));

  if (!isParticipant && !isCompany && req.user.role !== 'admin') {
    throw forbidden('You do not have access to this hiring pipeline');
  }

  res.status(200).json({ success: true, data: pipeline });
}

export async function getMyPipelines(req: Request, res: Response): Promise<void> {
  if (!req.user) throw unauthorized('Authentication required');

  let filter: Record<string, unknown> = {};
  if (req.user.role === 'company') {
    const company = await Company.findOne({ userId: req.user.userId }).select('_id').lean();
    if (!company) {
      res.status(200).json({ success: true, data: [] });
      return;
    }
    filter = { companyId: company._id };
  } else if (req.user.role === 'innovator') {
    filter = { participantId: req.user.userId };
  }

  const pipelines = await HiringPipeline.find(filter)
    .populate('participantId', 'name avatar')
    .populate('companyId', 'companyName logo')
    .sort({ updatedAt: -1 })
    .limit(100)
    .lean();

  res.status(200).json({ success: true, data: pipelines });
}
