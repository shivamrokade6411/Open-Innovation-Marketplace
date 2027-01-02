/*
 * Purpose: Backend security tracking, verifiable session lifecycle, suspicious login detection,
 * admin login notifications, and admin audit logging.
 * Security invariant: Never persist or emit passwords, raw JWTs, refresh tokens, cookies, API keys, or raw IPs.
 */

import mongoose from 'mongoose';
import type { Request } from 'express';
import type { SecuritySeverity, UserRole } from '@oim/shared';
import { User } from '../models/User.model';
import { LoginActivity, type ILoginActivityDocument } from '../models/LoginActivity.model';
import { UserSession, type IUserSessionDocument } from '../models/UserSession.model';
import { AdminAuditLog, type AdminAuditAction } from '../models/AdminAuditLog.model';
import { createNotification } from './notification.service';
import { disconnectSessionSockets } from '../sockets/notification.socket';
import { hashToken } from '../utils/jwt.utils';
import { extractClientInfo, type ParsedClientInfo } from '../utils/userAgent.utils';
import { logger } from '../middleware/errorHandler.middleware';

const DEFAULT_FAILED_THRESHOLD = 5;
const DEFAULT_FAILED_WINDOW_MINUTES = 15;
const DEFAULT_CONCURRENT_THRESHOLD = 4;
const PRE_SUCCESS_FAILURE_ALERT_COUNT = 3;

function getPositiveIntEnv(name: string, fallback: number, min = 1, max = 1000): number {
  const val = Number(process.env[name]);
  if (Number.isFinite(val) && val >= min && val <= max) {
    return Math.floor(val);
  }
  return fallback;
}

export function getSecurityConfig() {
  return {
    failedAttemptThreshold: getPositiveIntEnv('SECURITY_FAILED_ATTEMPT_THRESHOLD', DEFAULT_FAILED_THRESHOLD, 2, 100),
    failedWindowMinutes: getPositiveIntEnv('SECURITY_FAILED_WINDOW_MINUTES', DEFAULT_FAILED_WINDOW_MINUTES, 1, 1440),
    suspiciousConcurrentSessions: getPositiveIntEnv('SECURITY_SUSPICIOUS_CONCURRENT_SESSIONS', DEFAULT_CONCURRENT_THRESHOLD, 2, 50)
  };
}

export function formatTimestampIST(date: Date): string {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      dateStyle: 'medium',
      timeStyle: 'short',
      hour12: true
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

export async function notifyAdminsOfSecurityEvent(params: {
  title: string;
  body: string;
  priority: 'low' | 'medium' | 'high';
  data: Record<string, unknown>;
}): Promise<void> {
  try {
    const admins = await User.find({ role: 'admin', isActive: true }).select('_id').lean();
    if (!admins.length) return;

    await Promise.allSettled(
      admins.map((admin) =>
        createNotification(String(admin._id), 'system', {
          title: params.title,
          body: params.body,
          priority: params.priority,
          data: params.data
        })
      )
    );
  } catch (err) {
    logger.warn('Failed to send admin security notification', {
      message: err instanceof Error ? err.message : String(err)
    });
  }
}

async function shouldEmitSuspiciousAlert(
  email: string,
  ipHash: string,
  reason: string,
  windowStart: Date
): Promise<boolean> {
  const existing = await LoginActivity.findOne({
    eventType: 'suspicious_login',
    occurredAt: { $gte: windowStart },
    suspiciousReasons: reason,
    $or: [{ email: email.toLowerCase() }, ...(ipHash && ipHash !== 'unknown' ? [{ ipHash }] : [])]
  })
    .select('_id')
    .lean();
  return !existing;
}

/**
 * Create a new session ID prior to signing JWTs so both access and refresh tokens carry the `sid`.
 */
export function allocateSessionId(): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId();
}

/**
 * Persist a verifiable UserSession and record a login_success event, check for suspicious patterns,
 * and notify active administrator accounts via the existing notification service + Socket.IO.
 */
export async function createSessionAndRecordLogin(params: {
  sessionId: mongoose.Types.ObjectId;
  user: { _id: mongoose.Types.ObjectId | string; name: string; email: string; role: UserRole };
  refreshToken: string;
  expiresAt: Date;
  req: Request;
  isRegistration?: boolean;
}): Promise<{ session: IUserSessionDocument | null; activity: ILoginActivityDocument | null }> {
  const client: ParsedClientInfo = extractClientInfo(params.req);
  const now = new Date();
  const refreshTokenHash = hashToken(params.refreshToken);
  const email = params.user.email.toLowerCase().trim();
  const userId = new mongoose.Types.ObjectId(String(params.user._id));

  let session: IUserSessionDocument | null = null;
  let activity: ILoginActivityDocument | null = null;

  try {
    session = await UserSession.create({
      _id: params.sessionId,
      userId,
      role: params.user.role,
      refreshTokenHash,
      browser: client.browser,
      os: client.os,
      deviceType: client.deviceType,
      ipMasked: client.ipMasked,
      ipHash: client.ipHash,
      status: 'active',
      startedAt: now,
      lastActivityAt: now,
      expiresAt: params.expiresAt,
      endedAt: null
    });

    const config = getSecurityConfig();
    const windowStart = new Date(now.getTime() - config.failedWindowMinutes * 60 * 1000);
    const suspiciousReasons: string[] = [];

    // Check recent failed attempts before this successful login
    const recentFailures = await LoginActivity.countDocuments({
      eventType: 'login_failed',
      email,
      occurredAt: { $gte: windowStart }
    });
    if (recentFailures >= PRE_SUCCESS_FAILURE_ALERT_COUNT) {
      suspiciousReasons.push('multiple_failed_before_success');
    }

    // Enforce max active sessions in UserSession so active count matches real capacity
    const maxSessions = getPositiveIntEnv('MAX_ACTIVE_SESSIONS', 5, 1, 20);
    const activeSessionsOrdered = await UserSession.find({
      userId,
      status: 'active',
      expiresAt: { $gt: now }
    })
      .sort({ startedAt: -1 })
      .select('_id userId role browser os deviceType ipMasked')
      .lean();

    if (activeSessionsOrdered.length > maxSessions) {
      const evicted = activeSessionsOrdered.slice(maxSessions);
      const evictedIds = evicted.map((s) => s._id);
      await UserSession.updateMany(
        { _id: { $in: evictedIds }, status: 'active' },
        { $set: { status: 'revoked', endedAt: now, revokeReason: 'max_sessions_exceeded' } }
      );
      await LoginActivity.updateMany(
        { sessionId: { $in: evictedIds }, eventType: 'login_success', logoutAt: null },
        { $set: { logoutAt: now } }
      );
      await LoginActivity.insertMany(
        evicted.map((s) => ({
          userId,
          sessionId: s._id,
          name: params.user.name,
          email,
          role: params.user.role,
          eventType: 'session_revoked',
          result: 'revoked',
          failureReason: 'max_sessions_exceeded',
          browser: s.browser,
          os: s.os,
          deviceType: s.deviceType,
          ipMasked: s.ipMasked,
          ipHash: 'unknown',
          severity: 'info',
          suspiciousReasons: [],
          occurredAt: now,
          logoutAt: now
        }))
      );
      for (const s of evicted) {
        disconnectSessionSockets(String(s._id));
      }
    }

    // Check unusually high concurrent active sessions for this user
    const activeCount = Math.min(activeSessionsOrdered.length, maxSessions);
    if (activeCount >= config.suspiciousConcurrentSessions) {
      suspiciousReasons.push('high_concurrent_sessions');
    }

    const severity: SecuritySeverity = suspiciousReasons.length > 0 ? 'warning' : 'info';

    activity = await LoginActivity.create({
      userId,
      sessionId: session._id,
      name: params.user.name,
      email,
      role: params.user.role,
      eventType: 'login_success',
      result: 'success',
      browser: client.browser,
      os: client.os,
      deviceType: client.deviceType,
      ipMasked: client.ipMasked,
      ipHash: client.ipHash,
      severity,
      suspiciousReasons,
      occurredAt: now,
      logoutAt: null
    });

    // If suspicious signals were triggered, log a dedicated suspicious_login alert record (throttled)
    for (const reason of suspiciousReasons) {
      const shouldAlert = await shouldEmitSuspiciousAlert(email, client.ipHash, reason, windowStart);
      if (shouldAlert) {
        const alertRecord = await LoginActivity.create({
          userId,
          sessionId: session._id,
          name: params.user.name,
          email,
          role: params.user.role,
          eventType: 'suspicious_login',
          result: 'alert',
          browser: client.browser,
          os: client.os,
          deviceType: client.deviceType,
          ipMasked: client.ipMasked,
          ipHash: client.ipHash,
          severity: 'warning',
          suspiciousReasons: [reason],
          occurredAt: now
        });

        void notifyAdminsOfSecurityEvent({
          title: 'Suspicious Login Alert',
          body: `${params.user.name} (${params.user.role}) signed in with alert: ${reason.replace(/_/g, ' ')} at ${formatTimestampIST(now)} IST.`,
          priority: 'high',
          data: {
            kind: 'security_login_alert',
            loginActivityId: String(alertRecord._id),
            eventType: 'suspicious_login',
            userId: String(userId),
            userName: params.user.name,
            role: params.user.role,
            occurredAt: now.toISOString(),
            reason
          }
        });
      }
    }

    // Notify admins of every successful login (fire-and-forget so login latency is unaffected)
    if (!params.isRegistration) {
      void notifyAdminsOfSecurityEvent({
        title: `New Login: ${params.user.name}`,
        body: `${params.user.name} (${params.user.role}) logged in from ${client.browser} on ${client.os} at ${formatTimestampIST(now)} IST.`,
        priority: suspiciousReasons.length > 0 ? 'high' : params.user.role === 'admin' ? 'high' : 'low',
        data: {
          kind: 'security_login',
          loginActivityId: String(activity._id),
          eventType: 'login_success',
          userId: String(userId),
          userName: params.user.name,
          role: params.user.role,
          browser: client.browser,
          os: client.os,
          occurredAt: now.toISOString()
        }
      });
    }
  } catch (err) {
    logger.warn('Failed to persist login session/activity', {
      message: err instanceof Error ? err.message : String(err)
    });
  }

  return { session, activity };
}

/**
 * Record a failed login attempt separately and trigger a suspicious_login alert if thresholds are exceeded.
 */
export async function recordFailedLogin(params: {
  email: string;
  user?: { _id: mongoose.Types.ObjectId | string; name: string; role: UserRole } | null;
  reason: 'invalid_credentials' | 'account_inactive' | 'email_not_verified';
  req: Request;
}): Promise<void> {
  try {
    const client = extractClientInfo(params.req);
    const now = new Date();
    const email = params.email.toLowerCase().trim();
    const userId = params.user ? new mongoose.Types.ObjectId(String(params.user._id)) : null;

    await LoginActivity.create({
      userId,
      sessionId: null,
      name: params.user?.name ?? 'Unknown',
      email,
      role: params.user?.role ?? 'unknown',
      eventType: 'login_failed',
      result: 'failure',
      failureReason: params.reason,
      browser: client.browser,
      os: client.os,
      deviceType: client.deviceType,
      ipMasked: client.ipMasked,
      ipHash: client.ipHash,
      severity: 'warning',
      suspiciousReasons: [],
      occurredAt: now
    });

    const config = getSecurityConfig();
    const windowStart = new Date(now.getTime() - config.failedWindowMinutes * 60 * 1000);

    const [emailFailures, ipFailures] = await Promise.all([
      LoginActivity.countDocuments({
        eventType: 'login_failed',
        email,
        occurredAt: { $gte: windowStart }
      }),
      client.ipHash !== 'unknown'
        ? LoginActivity.countDocuments({
            eventType: 'login_failed',
            ipHash: client.ipHash,
            occurredAt: { $gte: windowStart }
          })
        : Promise.resolve(0)
    ]);

    const reasons: string[] = [];
    if (emailFailures >= config.failedAttemptThreshold) {
      reasons.push('repeated_failed_attempts_account');
    }
    if (ipFailures >= config.failedAttemptThreshold) {
      reasons.push('repeated_failed_attempts_source');
    }

    for (const reason of reasons) {
      const shouldAlert = await shouldEmitSuspiciousAlert(email, client.ipHash, reason, windowStart);
      if (!shouldAlert) continue;

      const alertRecord = await LoginActivity.create({
        userId,
        sessionId: null,
        name: params.user?.name ?? 'Unknown',
        email,
        role: params.user?.role ?? 'unknown',
        eventType: 'suspicious_login',
        result: 'alert',
        failureReason: params.reason,
        browser: client.browser,
        os: client.os,
        deviceType: client.deviceType,
        ipMasked: client.ipMasked,
        ipHash: client.ipHash,
        severity: 'critical',
        suspiciousReasons: [reason],
        occurredAt: now
      });

      void notifyAdminsOfSecurityEvent({
        title: 'Security Alert: Repeated Failed Logins',
        body: `${Math.max(emailFailures, ipFailures)} failed login attempts detected for ${email} within ${config.failedWindowMinutes} minutes.`,
        priority: 'high',
        data: {
          kind: 'security_login_alert',
          loginActivityId: String(alertRecord._id),
          eventType: 'suspicious_login',
          userId: userId ? String(userId) : null,
          userName: params.user?.name ?? 'Unknown',
          role: params.user?.role ?? 'unknown',
          occurredAt: now.toISOString(),
          reason
        }
      });
    }
  } catch (err) {
    logger.warn('Failed to record failed login event', {
      message: err instanceof Error ? err.message : String(err)
    });
  }
}

/**
 * Mark a session logged out, backfill logoutAt on its login_success event, and create a logout record.
 */
export async function recordLogout(params: {
  sessionId?: string | null;
  userId?: string | null;
  refreshToken?: string;
  req: Request;
}): Promise<void> {
  try {
    const now = new Date();
    const client = extractClientInfo(params.req);

    let session: IUserSessionDocument | null = null;
    if (params.sessionId && mongoose.isValidObjectId(params.sessionId)) {
      session = await UserSession.findById(params.sessionId);
    } else if (params.refreshToken) {
      session = await UserSession.findOne({ refreshTokenHash: hashToken(params.refreshToken) });
    }

    if (session && session.status === 'active') {
      await UserSession.updateOne(
        { _id: session._id },
        { $set: { status: 'logged_out', endedAt: now, lastActivityAt: now } }
      );
    }

    const effectiveUserId = session?.userId ?? (params.userId && mongoose.isValidObjectId(params.userId) ? new mongoose.Types.ObjectId(params.userId) : null);
    if (!effectiveUserId) return;

    const user = await User.findById(effectiveUserId).select('name email role').lean();
    if (!user) return;

    if (session) {
      await LoginActivity.updateMany(
        { sessionId: session._id, eventType: 'login_success', logoutAt: null },
        { $set: { logoutAt: now } }
      );
    }

    await LoginActivity.create({
      userId: effectiveUserId,
      sessionId: session?._id ?? null,
      name: user.name,
      email: user.email,
      role: user.role,
      eventType: 'logout',
      result: 'success',
      browser: session?.browser ?? client.browser,
      os: session?.os ?? client.os,
      deviceType: session?.deviceType ?? client.deviceType,
      ipMasked: session?.ipMasked ?? client.ipMasked,
      ipHash: client.ipHash,
      severity: 'info',
      suspiciousReasons: [],
      occurredAt: now,
      logoutAt: now
    });
  } catch (err) {
    logger.warn('Failed to record logout event', {
      message: err instanceof Error ? err.message : String(err)
    });
  }
}

/**
 * Validate and rotate a session's stored refreshTokenHash during token refresh.
 * Returns { allowed: false } if the session was explicitly revoked or expired.
 */
export async function rotateSessionOnRefresh(params: {
  sessionId?: string;
  userId: string;
  newRefreshToken: string;
  expiresAt: Date;
}): Promise<{ allowed: boolean; sessionId?: mongoose.Types.ObjectId }> {
  if (!params.sessionId || !mongoose.isValidObjectId(params.sessionId)) {
    return { allowed: true };
  }

  const now = new Date();
  const session = await UserSession.findOne({
    _id: params.sessionId,
    userId: params.userId
  }).lean();

  if (!session) {
    return { allowed: false };
  }

  if (session.status !== 'active') {
    return { allowed: false };
  }

  if (session.expiresAt <= now) {
    await UserSession.updateOne(
      { _id: session._id, status: 'active' },
      { $set: { status: 'expired', endedAt: now } }
    );
    await writeSessionLifecycleEvent(session, 'session_expired', 'expired', now);
    return { allowed: false };
  }

  await UserSession.updateOne(
    { _id: session._id },
    {
      $set: {
        refreshTokenHash: hashToken(params.newRefreshToken),
        lastActivityAt: now,
        expiresAt: params.expiresAt
      }
    }
  );

  return { allowed: true, sessionId: session._id };
}

/**
 * Revoke all active sessions for a user (used on password reset, password change, or token reuse detection).
 */
export async function revokeAllUserSessions(params: {
  userId: string | mongoose.Types.ObjectId;
  reason: string;
  revokedBy?: string | mongoose.Types.ObjectId | null;
}): Promise<number> {
  try {
    const now = new Date();
    const userId = new mongoose.Types.ObjectId(String(params.userId));
    const activeSessions = await UserSession.find({ userId, status: 'active' }).lean();
    if (!activeSessions.length) return 0;

    const revokedBy = params.revokedBy ? new mongoose.Types.ObjectId(String(params.revokedBy)) : null;
    await UserSession.updateMany(
      { userId, status: 'active' },
      { $set: { status: 'revoked', endedAt: now, revokedBy, revokeReason: params.reason } }
    );

    const user = await User.findById(userId).select('name email role').lean();
    const sessionIds = activeSessions.map((s) => s._id);

    await LoginActivity.updateMany(
      { sessionId: { $in: sessionIds }, eventType: 'login_success', logoutAt: null },
      { $set: { logoutAt: now } }
    );

    if (user) {
      await LoginActivity.insertMany(
        activeSessions.map((s) => ({
          userId,
          sessionId: s._id,
          name: user.name,
          email: user.email,
          role: user.role,
          eventType: 'session_revoked',
          result: 'revoked',
          failureReason: params.reason,
          browser: s.browser,
          os: s.os,
          deviceType: s.deviceType,
          ipMasked: s.ipMasked,
          ipHash: 'unknown',
          severity: 'warning',
          suspiciousReasons: [],
          occurredAt: now,
          logoutAt: now
        }))
      );
    }

    for (const s of activeSessions) {
      disconnectSessionSockets(String(s._id));
    }

    return activeSessions.length;
  } catch (err) {
    logger.warn('Failed to revoke user sessions', {
      message: err instanceof Error ? err.message : String(err)
    });
    return 0;
  }
}

async function writeSessionLifecycleEvent(
  session: Pick<IUserSessionDocument, '_id' | 'userId' | 'role' | 'browser' | 'os' | 'deviceType' | 'ipMasked'>,
  eventType: 'session_expired' | 'session_revoked',
  result: 'expired' | 'revoked',
  now: Date,
  reason?: string
): Promise<void> {
  const user = await User.findById(session.userId).select('name email role').lean();
  await LoginActivity.updateMany(
    { sessionId: session._id, eventType: 'login_success', logoutAt: null },
    { $set: { logoutAt: now } }
  );
  await LoginActivity.create({
    userId: session.userId,
    sessionId: session._id,
    name: user?.name ?? 'Unknown',
    email: user?.email ?? 'unknown@unknown',
    role: user?.role ?? session.role,
    eventType,
    result,
    failureReason: reason,
    browser: session.browser,
    os: session.os,
    deviceType: session.deviceType,
    ipMasked: session.ipMasked,
    ipHash: 'unknown',
    severity: eventType === 'session_revoked' ? 'warning' : 'info',
    suspiciousReasons: [],
    occurredAt: now,
    logoutAt: now
  });
}

/**
 * Mark active sessions that have passed their expiry timestamp as expired and log session_expired events.
 */
export async function expireStaleSessions(): Promise<number> {
  try {
    const now = new Date();
    const stale = await UserSession.find({
      status: 'active',
      expiresAt: { $lte: now }
    })
      .limit(200)
      .lean();

    if (!stale.length) return 0;

    const ids = stale.map((s) => s._id);
    await UserSession.updateMany(
      { _id: { $in: ids }, status: 'active' },
      { $set: { status: 'expired', endedAt: now } }
    );

    const userIds = Array.from(new Set(stale.map((s) => String(s.userId))));
    const users = await User.find({ _id: { $in: userIds } }).select('name email role').lean();
    const userMap = new Map(users.map((u) => [String(u._id), u]));

    await LoginActivity.updateMany(
      { sessionId: { $in: ids }, eventType: 'login_success', logoutAt: null },
      { $set: { logoutAt: now } }
    );

    await LoginActivity.insertMany(
      stale.map((s) => {
        const user = userMap.get(String(s.userId));
        return {
          userId: s.userId,
          sessionId: s._id,
          name: user?.name ?? 'Unknown',
          email: user?.email ?? 'unknown@unknown',
          role: user?.role ?? s.role,
          eventType: 'session_expired',
          result: 'expired',
          browser: s.browser,
          os: s.os,
          deviceType: s.deviceType,
          ipMasked: s.ipMasked,
          ipHash: 'unknown',
          severity: 'info',
          suspiciousReasons: [],
          occurredAt: now,
          logoutAt: now
        };
      })
    );

    return stale.length;
  } catch (err) {
    logger.warn('Failed to expire stale sessions', {
      message: err instanceof Error ? err.message : String(err)
    });
    return 0;
  }
}

/**
 * Revoke a single active session on behalf of an authorized admin, disconnect its socket,
 * write a session_revoked event, and record an AdminAuditLog entry.
 */
export async function revokeSingleSessionByAdmin(params: {
  sessionId: string;
  adminId: string;
  adminEmail: string;
  reason: string;
}): Promise<{ session: IUserSessionDocument | null; alreadyEnded: boolean }> {
  const now = new Date();
  const session = await UserSession.findById(params.sessionId).lean();
  if (!session) {
    return { session: null, alreadyEnded: false };
  }

  if (session.status !== 'active') {
    return { session, alreadyEnded: true };
  }

  const revokedBy = new mongoose.Types.ObjectId(params.adminId);
  const updated = await UserSession.findOneAndUpdate(
    { _id: session._id, status: 'active' },
    {
      $set: {
        status: 'revoked',
        endedAt: now,
        lastActivityAt: now,
        revokedBy,
        revokeReason: params.reason
      }
    },
    { new: true }
  ).lean();

  if (!updated) {
    return { session, alreadyEnded: true };
  }

  await writeSessionLifecycleEvent(updated, 'session_revoked', 'revoked', now, params.reason);
  disconnectSessionSockets(String(updated._id));

  // If the user has zero remaining active sessions, clear legacy refreshTokens array too
  const remainingActive = await UserSession.countDocuments({
    userId: updated.userId,
    status: 'active',
    expiresAt: { $gt: now }
  });
  if (remainingActive === 0) {
    await User.updateOne({ _id: updated.userId }, { $set: { refreshTokens: [] } });
  }

  await logAdminAudit({
    adminId: params.adminId,
    adminEmail: params.adminEmail,
    action: 'revoke_session',
    targetType: 'session',
    targetId: String(updated._id),
    metadata: {
      targetUserId: String(updated.userId),
      targetRole: updated.role,
      reason: params.reason
    }
  });

  return { session: updated, alreadyEnded: false };
}

/**
 * Record an administrative Security Center action in the AdminAuditLog collection.
 */
export async function logAdminAudit(params: {
  adminId: string;
  adminEmail: string;
  action: AdminAuditAction;
  targetType: 'session' | 'user' | 'security_logs';
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await AdminAuditLog.create({
      adminId: new mongoose.Types.ObjectId(params.adminId),
      adminEmail: params.adminEmail.toLowerCase().trim(),
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId ?? null,
      metadata: params.metadata ?? {},
      occurredAt: new Date()
    });
  } catch (err) {
    logger.warn('Failed to record admin audit log', {
      message: err instanceof Error ? err.message : String(err)
    });
  }
}
