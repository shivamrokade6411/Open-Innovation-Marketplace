/*
 * Purpose: Certificate issuance and verification handlers with strict authorization.
 */

import mongoose from 'mongoose';
import type { Response } from 'express';
import { createHash, randomBytes } from 'crypto';
import QRCode from 'qrcode';
import { Certificate } from '../models/Certificate.model';
import { Submission } from '../models/Submission.model';
import { Challenge } from '../models/Challenge.model';
import { Company } from '../models/Company.model';
import type { AuthRequest } from '../types/express';

function generateCertificateHash(submissionId: string, userId: string, timestamp: string): string {
  const data = `${submissionId}-${userId}-${timestamp}-${randomBytes(16).toString('hex')}`;
  return createHash('sha256').update(data).digest('hex');
}

function generateCertificateNumber(): string {
  return `CERT-${Date.now()}-${randomBytes(4).toString('hex').toUpperCase()}`;
}

export const issueCertificate = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || (req.user.role !== 'company' && req.user.role !== 'admin')) {
      return res.status(403).json({ success: false, message: 'Only challenge owners or admins can issue certificates' });
    }

    const { submissionId, rewardAmount = 0, type = 'participant' } = req.body ?? {};
    if (!submissionId || !mongoose.isValidObjectId(submissionId)) {
      return res.status(400).json({ success: false, message: 'A valid submissionId is required' });
    }
    if (!['winner', 'participant', 'finalist'].includes(type)) {
      return res.status(400).json({ success: false, message: 'Invalid certificate type' });
    }

    const submission = (await Submission.findById(submissionId)
      .populate('userId', 'name')
      .populate('challengeId', 'title companyId')) as any;

    if (!submission) {
      return res.status(404).json({ success: false, message: 'Submission not found' });
    }

    if (req.user.role === 'company') {
      const company = await Company.findOne({ userId: req.user.id }).select('_id').lean();
      if (!company || String(submission.challengeId?.companyId) !== String(company._id)) {
        return res.status(403).json({ success: false, message: 'You can only issue certificates for your own challenges' });
      }
    }

    const existing = await Certificate.findOne({ submissionId });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Certificate already issued for this submission' });
    }

    const timestamp = new Date().toISOString();
    const hash = generateCertificateHash(String(submissionId), String(submission.userId._id), timestamp);
    const certificateNumber = generateCertificateNumber();
    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').split(',')[0].trim().replace(/\/+$/, '');
    const verificationUrl = `${frontendUrl}/certificates/verify?hash=${hash}`;
    const qrCode = await QRCode.toDataURL(verificationUrl);

    const safeRewardAmount = Number.isFinite(Number(rewardAmount)) && Number(rewardAmount) >= 0 ? Number(rewardAmount) : 0;

    const certificate = await Certificate.create({
      userId: submission.userId._id,
      challengeId: submission.challengeId._id,
      submissionId: submission._id,
      certificateNumber,
      hash,
      type,
      qrCode,
      verificationUrl,
      rewardAmount: safeRewardAmount,
      rewardCurrency: 'USD',
      metadata: {
        submissionTitle: submission.title,
        challenge: submission.challengeId.title,
        submitterName: submission.userId.name,
        issuedAt: timestamp,
        submissionScore: submission.score || 0
      }
    });

    await Submission.findByIdAndUpdate(submissionId, { certificateId: certificate._id });

    return res.status(201).json({ success: true, data: certificate, message: 'Certificate issued successfully' });
  } catch (error) {
    console.error('[Certificate] Issue error:', error);
    return res.status(500).json({ success: false, message: 'Failed to issue certificate' });
  }
};

export const verifyCertificate = async (req: AuthRequest, res: Response) => {
  try {
    const { hash } = req.params;
    if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) {
      return res.status(400).json({ success: false, message: 'Invalid certificate hash format', isValid: false });
    }

    const certificate = (await Certificate.findOne({ hash: hash.toLowerCase() })
      .populate('userId', 'name avatar')
      .populate('challengeId', 'title description')
      .populate('submissionId', 'title score')) as any;

    if (!certificate) {
      return res.status(404).json({ success: false, message: 'Certificate not found', isValid: false, data: null });
    }

    if (certificate.isRevoked) {
      return res.json({
        success: false,
        message: 'Certificate has been revoked',
        isValid: false,
        data: {
          certificateNumber: certificate.certificateNumber,
          recipient: certificate.userId?.name,
          challenge: certificate.challengeId?.title,
          revokedAt: certificate.updatedAt
        }
      });
    }

    return res.json({
      success: true,
      isValid: true,
      message: 'Certificate is valid',
      data: {
        certificateNumber: certificate.certificateNumber,
        recipient: certificate.userId?.name,
        challenge: certificate.challengeId?.title,
        type: certificate.type,
        issuedAt: certificate.issueDate,
        submissionScore: certificate.submissionId?.score ?? 0,
        rewardAmount: certificate.rewardAmount,
        rewardCurrency: certificate.rewardCurrency,
        payoutStatus: certificate.payoutStatus
      }
    });
  } catch (error) {
    console.error('[Certificate] Verify error:', error);
    return res.status(500).json({ success: false, message: 'Failed to verify certificate', isValid: false });
  }
};

export const getCertificate = async (req: AuthRequest, res: Response) => {
  try {
    const { certificateId } = req.params;
    if (!mongoose.isValidObjectId(certificateId)) {
      return res.status(400).json({ success: false, message: 'Invalid certificate ID' });
    }

    const certificate = (await Certificate.findById(certificateId)
      .populate('userId', 'name avatar')
      .populate('challengeId', 'title description')
      .populate('submissionId', 'title score status')) as any;

    if (!certificate) {
      return res.status(404).json({ success: false, message: 'Certificate not found' });
    }

    const isOwner = String(certificate.userId?._id ?? certificate.userId) === req.user?.id;
    const isAdmin = req.user?.role === 'admin';
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Forbidden' });
    }

    return res.json({ success: true, data: certificate });
  } catch (error) {
    console.error('[Certificate] Get error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch certificate' });
  }
};

export const getUserCertificates = async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user?.id;
    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized' });
    }

    const certificates = await Certificate.find({ userId })
      .populate('challengeId', 'title slug')
      .populate('submissionId', 'title score')
      .sort({ issueDate: -1 })
      .lean();

    return res.json({ success: true, data: certificates, count: certificates.length });
  } catch (error) {
    console.error('[Certificate] GetUser error:', error);
    return res.status(500).json({ success: false, message: 'Failed to fetch certificates' });
  }
};

export const updatePayoutStatus = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only administrators can update payout status' });
    }
    const { certificateId } = req.params;
    if (!mongoose.isValidObjectId(certificateId)) {
      return res.status(400).json({ success: false, message: 'Invalid certificate ID' });
    }
    const { payoutStatus, txRef } = req.body ?? {};
    if (!['pending', 'processing', 'completed', 'failed'].includes(payoutStatus)) {
      return res.status(400).json({ success: false, message: 'Invalid payout status' });
    }

    const certificate = await Certificate.findByIdAndUpdate(
      certificateId,
      { payoutStatus, txRef: typeof txRef === 'string' ? txRef.trim() : null },
      { new: true }
    );
    if (!certificate) {
      return res.status(404).json({ success: false, message: 'Certificate not found' });
    }

    return res.json({ success: true, data: certificate, message: 'Payout status updated' });
  } catch (error) {
    console.error('[Certificate] UpdatePayout error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update payout status' });
  }
};

export const revokeCertificate = async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user || req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Only administrators can revoke certificates' });
    }
    const { certificateId } = req.params;
    if (!mongoose.isValidObjectId(certificateId)) {
      return res.status(400).json({ success: false, message: 'Invalid certificate ID' });
    }
    const { reason } = req.body ?? {};

    const cert = await Certificate.findById(certificateId);
    if (!cert) {
      return res.status(404).json({ success: false, message: 'Certificate not found' });
    }

    const existingMeta =
      cert.metadata instanceof Map ? Object.fromEntries(cert.metadata.entries()) : (cert.metadata ?? {});
    cert.isRevoked = true;
    cert.metadata = {
      ...existingMeta,
      revokedAt: new Date().toISOString(),
      revokeReason: typeof reason === 'string' ? reason.trim().slice(0, 500) : 'Revoked by administrator'
    } as any;
    await cert.save();

    return res.json({ success: true, data: cert, message: 'Certificate revoked' });
  } catch (error) {
    console.error('[Certificate] Revoke error:', error);
    return res.status(500).json({ success: false, message: 'Failed to revoke certificate' });
  }
};
