/*
 * Purpose: Protected Admin Security Center controller.
 * All routes enforce authenticateJWT + adminOnly at router level and re-verify req.user.role === 'admin'.
 * Never exposes passwords, JWTs, refresh tokens, cookies, API keys, or raw IP addresses.
 */

import type { Request, Response } from 'express';
import { User } from '../models/User.model';
import { LoginActivity } from '../models/LoginActivity.model';
import { UserSession } from '../models/UserSession.model';
import { AdminAuditLog } from '../models/AdminAuditLog.model';
import { AppError, forbidden, notFound, unauthorized } from '../middleware/errorHandler.middleware';
import { parsePagination, safeRegex } from '../utils/security.utils';
import { getSecurityRetentionDays } from '../utils/userAgent.utils';
import {
  expireStaleSessions,
  getSecurityConfig,
  revokeSingleSessionByAdmin
} from '../services/security.service';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Compute the UTC timestamp corresponding to 00:00:00 IST of the current IST calendar day.
 */
function getStartOfTodayIST(): Date {
  const nowUtcMs = Date.now();
  const istNow = new Date(nowUtcMs + IST_OFFSET_MS);
  const istMidnightUtcMs =
    Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate()) - IST_OFFSET_MS;
  return new Date(istMidnightUtcMs);
}

function assertAdmin(req: Request): { userId: string; email: string } {
  if (!req.user) throw unauthorized('Authentication required');
  if (req.user.role !== 'admin') throw forbidden('Administrator privileges required');
  return { userId: req.user.userId, email: req.user.email };
}

function parseDateFilter(fromRaw: unknown, toRaw: unknown): Record<string, Date> | null {
  const range: Record<string, Date> = {};
  if (typeof fromRaw === 'string' && fromRaw.trim()) {
    const fromDate = new Date(fromRaw);
    if (!Number.isNaN(fromDate.getTime())) {
      range.$gte = fromDate;
    }
  }
  if (typeof toRaw === 'string' && toRaw.trim()) {
    const toDate = new Date(toRaw);
    if (!Number.isNaN(toDate.getTime())) {
      // If date-only string (YYYY-MM-DD), include the entire day
      if (/^\d{4}-\d{2}-\d{2}$/.test(toRaw.trim())) {
        toDate.setUTCHours(23, 59, 59, 999);
      }
      range.$lte = toDate;
    }
  }
  return Object.keys(range).length > 0 ? range : null;
}

export async function getSecurityOverview(req: Request, res: Response): Promise<void> {
  assertAdmin(req);
  await expireStaleSessions();

  const now = new Date();
  const startOfTodayIST = getStartOfTodayIST();

  const [
    totalRegisteredAccounts,
    successfulLoginsToday,
    activeSessions,
    failedLoginAttemptsToday,
    failedLoginAttemptsTotal,
    suspiciousEventsToday,
    suspiciousEventsTotal
  ] = await Promise.all([
    User.countDocuments(),
    LoginActivity.countDocuments({
      eventType: 'login_success',
      occurredAt: { $gte: startOfTodayIST }
    }),
    UserSession.countDocuments({
      status: 'active',
      expiresAt: { $gt: now }
    }),
    LoginActivity.countDocuments({
      eventType: 'login_failed',
      occurredAt: { $gte: startOfTodayIST }
    }),
    LoginActivity.countDocuments({
      eventType: 'login_failed'
    }),
    LoginActivity.countDocuments({
      eventType: 'suspicious_login',
      occurredAt: { $gte: startOfTodayIST }
    }),
    LoginActivity.countDocuments({
      eventType: 'suspicious_login'
    })
  ]);

  res.status(200).json({
    success: true,
    data: {
      totalRegisteredAccounts,
      successfulLoginsToday,
      activeSessions,
      failedLoginAttemptsToday,
      failedLoginAttemptsTotal,
      suspiciousEventsToday,
      suspiciousEventsTotal,
      retentionDays: getSecurityRetentionDays(),
      thresholds: getSecurityConfig(),
      dayStartUtc: startOfTodayIST.toISOString(),
      timezone: 'Asia/Kolkata'
    }
  });
}

export async function getLoginActivity(req: Request, res: Response): Promise<void> {
  assertAdmin(req);
  await expireStaleSessions();

  const { page, limit, skip } = parsePagination(req.query.page, req.query.limit, 25, 100);
  const filter: Record<string, unknown> = {};

  if (req.query.eventType && req.query.eventType !== 'all') {
    filter.eventType = String(req.query.eventType);
  }
  if (req.query.role && req.query.role !== 'all') {
    filter.role = String(req.query.role);
  }
  if (req.query.result && req.query.result !== 'all') {
    filter.result = String(req.query.result);
  }
  if (req.query.severity && req.query.severity !== 'all') {
    filter.severity = String(req.query.severity);
  }

  const dateRange = parseDateFilter(req.query.from, req.query.to);
  if (dateRange) {
    filter.occurredAt = dateRange;
  }

  if (req.query.search) {
    const regex = safeRegex(String(req.query.search), 100);
    filter.$or = [{ name: regex }, { email: regex }, { browser: regex }, { os: regex }];
  }

  const [total, items] = await Promise.all([
    LoginActivity.countDocuments(filter),
    LoginActivity.find(filter)
      .select(
        'userId sessionId name email role eventType result failureReason browser os deviceType ipMasked severity suspiciousReasons occurredAt logoutAt'
      )
      .sort({ occurredAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
  ]);

  // Attach verified current session status from UserSession collection
  const sessionIds = Array.from(
    new Set(items.map((item) => (item.sessionId ? String(item.sessionId) : null)).filter(Boolean))
  ) as string[];

  const sessionMap = new Map<string, { status: string; expiresAt: Date; endedAt?: Date | null }>();
  if (sessionIds.length > 0) {
    const now = new Date();
    const sessions = await UserSession.find({ _id: { $in: sessionIds } })
      .select('_id status expiresAt endedAt')
      .lean();
    for (const s of sessions) {
      const effectiveStatus = s.status === 'active' && s.expiresAt <= now ? 'expired' : s.status;
      sessionMap.set(String(s._id), {
        status: effectiveStatus,
        expiresAt: s.expiresAt,
        endedAt: s.endedAt ?? null
      });
    }
  }

  const enriched = items.map((item) => {
    const sessionInfo = item.sessionId ? sessionMap.get(String(item.sessionId)) : undefined;
    return {
      ...item,
      _id: String(item._id),
      userId: item.userId ? String(item.userId) : null,
      sessionId: item.sessionId ? String(item.sessionId) : null,
      sessionStatus: sessionInfo?.status ?? null,
      sessionExpiresAt: sessionInfo?.expiresAt ?? null,
      logoutAt: item.logoutAt ?? sessionInfo?.endedAt ?? null
    };
  });

  res.status(200).json({
    success: true,
    data: enriched,
    meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) }
  });
}

export async function getLoginActivityById(req: Request, res: Response): Promise<void> {
  assertAdmin(req);
  const { id } = req.params;

  const record = await LoginActivity.findById(id)
    .select(
      'userId sessionId name email role eventType result failureReason browser os deviceType ipMasked severity suspiciousReasons occurredAt logoutAt'
    )
    .lean();

  if (!record) {
    throw notFound('Login activity record not found');
  }

  let sessionInfo: Record<string, unknown> | null = null;
  if (record.sessionId) {
    const session = await UserSession.findById(record.sessionId)
      .select('_id role browser os deviceType ipMasked status startedAt lastActivityAt expiresAt endedAt revokeReason')
      .lean();
    if (session) {
      const now = new Date();
      sessionInfo = {
        ...session,
        _id: String(session._id),
        status: session.status === 'active' && session.expiresAt <= now ? 'expired' : session.status
      };
    }
  }

  res.status(200).json({
    success: true,
    data: {
      ...record,
      _id: String(record._id),
      userId: record.userId ? String(record.userId) : null,
      sessionId: record.sessionId ? String(record.sessionId) : null,
      session: sessionInfo,
      sessionStatus: sessionInfo ? sessionInfo.status : null
    }
  });
}

export async function getSessions(req: Request, res: Response): Promise<void> {
  assertAdmin(req);
  await expireStaleSessions();

  const { page, limit, skip } = parsePagination(req.query.page, req.query.limit, 25, 100);
  const status = String(req.query.status ?? 'active');
  const now = new Date();

  const filter: Record<string, unknown> = {};
  if (status === 'active') {
    filter.status = 'active';
    filter.expiresAt = { $gt: now };
  } else if (status !== 'all') {
    filter.status = status;
  }

  if (req.query.role && req.query.role !== 'all') {
    filter.role = String(req.query.role);
  }

  if (req.query.search) {
    const regex = safeRegex(String(req.query.search), 100);
    const matchedUsers = await User.find({ $or: [{ name: regex }, { email: regex }] })
      .select('_id')
      .limit(100)
      .lean();
    filter.$or = [
      { userId: { $in: matchedUsers.map((u) => u._id) } },
      { browser: regex },
      { os: regex }
    ];
  }

  const [total, sessions] = await Promise.all([
    UserSession.countDocuments(filter),
    UserSession.find(filter)
      .select('_id userId role browser os deviceType ipMasked status startedAt lastActivityAt expiresAt endedAt revokedBy revokeReason')
      .sort({ lastActivityAt: -1, startedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
  ]);

  const userIds = Array.from(new Set(sessions.map((s) => String(s.userId))));
  const users = await User.find({ _id: { $in: userIds } }).select('name email role').lean();
  const userMap = new Map(users.map((u) => [String(u._id), u]));

  const enriched = sessions.map((s) => {
    const owner = userMap.get(String(s.userId));
    const effectiveStatus = s.status === 'active' && s.expiresAt <= now ? 'expired' : s.status;
    return {
      _id: String(s._id),
      userId: String(s.userId),
      userName: owner?.name ?? 'Deleted User',
      userEmail: owner?.email ?? 'unknown',
      role: owner?.role ?? s.role,
      browser: s.browser,
      os: s.os,
      deviceType: s.deviceType,
      ipMasked: s.ipMasked,
      status: effectiveStatus,
      startedAt: s.startedAt,
      lastActivityAt: s.lastActivityAt,
      expiresAt: s.expiresAt,
      endedAt: s.endedAt ?? null,
      revokedBy: s.revokedBy ? String(s.revokedBy) : null,
      revokeReason: s.revokeReason,
      isCurrentSession: Boolean(req.user?.sid && req.user.sid === String(s._id))
    };
  });

  res.status(200).json({
    success: true,
    data: enriched,
    meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) }
  });
}

export async function revokeSession(req: Request, res: Response): Promise<void> {
  const admin = assertAdmin(req);
  const { sessionId } = req.params;
  const reason = typeof req.body?.reason === 'string' && req.body.reason.trim()
    ? req.body.reason.trim()
    : 'revoked_by_admin';
  const confirmSelfRevoke = Boolean(req.body?.confirmSelfRevoke);

  if (req.user?.sid && req.user.sid === sessionId && !confirmSelfRevoke) {
    throw new AppError(
      'Cannot revoke your current admin session without explicit confirmation.',
      400,
      'SELF_REVOKE_REQUIRES_CONFIRMATION'
    );
  }

  const result = await revokeSingleSessionByAdmin({
    sessionId,
    adminId: admin.userId,
    adminEmail: admin.email,
    reason
  });

  if (!result.session) {
    throw notFound('Session not found');
  }

  if (result.alreadyEnded) {
    res.status(200).json({
      success: true,
      message: `Session is already ${result.session.status}`,
      data: {
        _id: String(result.session._id),
        status: result.session.status
      }
    });
    return;
  }

  res.status(200).json({
    success: true,
    message: 'Session revoked successfully',
    data: {
      _id: String(result.session._id),
      status: 'revoked',
      endedAt: result.session.endedAt
    }
  });
}

export async function getSecurityEvents(req: Request, res: Response): Promise<void> {
  // Security events feed uses the exact same strict admin projection and filters
  return getLoginActivity(req, res);
}

export async function getAdminAuditLogs(req: Request, res: Response): Promise<void> {
  assertAdmin(req);
  const { page, limit, skip } = parsePagination(req.query.page, req.query.limit, 25, 100);

  const filter: Record<string, unknown> = {};
  if (req.query.action && req.query.action !== 'all') {
    filter.action = String(req.query.action);
  }

  const [total, logs] = await Promise.all([
    AdminAuditLog.countDocuments(filter),
    AdminAuditLog.find(filter)
      .select('_id adminId adminEmail action targetType targetId metadata occurredAt')
      .sort({ occurredAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean()
  ]);

  res.status(200).json({
    success: true,
    data: logs.map((l) => ({
      ...l,
      _id: String(l._id),
      adminId: String(l.adminId)
    })),
    meta: { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) }
  });
}

// Re-exported for unit testing
export { getStartOfTodayIST };
