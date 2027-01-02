/*
 * Purpose: Formatting helpers and status badge styles for the Admin Security Center UI.
 * Displays login dates and times consistently in IST (Asia/Kolkata).
 */

export function formatDateIST(value?: string | Date | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(d);
}

export function formatTimeIST(value?: string | Date | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return `${new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  }).format(d)} IST`;
}

export function formatDateTimeIST(value?: string | Date | null): string {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return `${formatDateIST(d)}, ${formatTimeIST(d)}`;
}

export function getRoleBadgeClass(role: string): string {
  switch (role) {
    case 'admin':
      return 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20';
    case 'company':
      return 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20';
    case 'innovator':
      return 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border border-cyan-500/20';
    default:
      return 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20';
  }
}

export function getRoleDisplayLabel(role: string): string {
  if (role === 'innovator') return 'Student / Innovator';
  if (role === 'company') return 'Company';
  if (role === 'admin') return 'Admin';
  return 'Unknown';
}

export function getSessionStatusClass(status?: string | null): string {
  switch (status) {
    case 'active':
      return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20';
    case 'logged_out':
      return 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20';
    case 'expired':
      return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20';
    case 'revoked':
      return 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20';
    default:
      return 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border border-slate-500/20';
  }
}

export function getEventLabel(eventType: string): string {
  switch (eventType) {
    case 'login_success':
      return 'Login Success';
    case 'login_failed':
      return 'Failed Login';
    case 'logout':
      return 'Logout';
    case 'session_expired':
      return 'Session Expired';
    case 'session_revoked':
      return 'Session Revoked';
    case 'suspicious_login':
      return 'Suspicious Activity';
    default:
      return eventType.replace(/_/g, ' ');
  }
}

export function getEventBadgeClass(eventType: string): string {
  switch (eventType) {
    case 'login_success':
      return 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20';
    case 'login_failed':
      return 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20';
    case 'logout':
      return 'bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-500/20';
    case 'session_expired':
      return 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20';
    case 'session_revoked':
      return 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20';
    case 'suspicious_login':
      return 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20';
    default:
      return 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/20';
  }
}

export function getSeverityClass(severity: string): string {
  switch (severity) {
    case 'critical':
      return 'bg-red-500/15 text-red-600 dark:text-red-400 border border-red-500/30';
    case 'warning':
      return 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30';
    default:
      return 'bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20';
  }
}

export function formatReasonLabel(reason?: string): string {
  if (!reason) return '—';
  return reason
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}
