/*
 * Purpose: Searchable, filterable, paginated Login Activity table with IST timestamps and detail drawer/modal.
 */

'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, ChevronLeft, ChevronRight, Eye, X, Loader2 } from 'lucide-react';
import { api } from '../../../services/api';
import {
  formatDateIST,
  formatDateTimeIST,
  formatReasonLabel,
  formatTimeIST,
  getEventBadgeClass,
  getEventLabel,
  getRoleBadgeClass,
  getRoleDisplayLabel,
  getSessionStatusClass,
  getSeverityClass
} from './securityFormat';

export interface LoginActivityRecord {
  _id: string;
  userId?: string | null;
  sessionId?: string | null;
  name: string;
  email: string;
  role: string;
  eventType: string;
  result: string;
  failureReason?: string;
  browser: string;
  os: string;
  deviceType: string;
  ipMasked: string;
  severity: string;
  suspiciousReasons: string[];
  occurredAt: string;
  logoutAt?: string | null;
  sessionStatus?: string | null;
}

export function LoginActivityTable({
  selectedActivityId,
  onClearSelectedActivity,
  defaultEventType = 'login_success'
}: {
  selectedActivityId?: string | null;
  onClearSelectedActivity?: () => void;
  defaultEventType?: string;
}): JSX.Element {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('all');
  const [eventType, setEventType] = useState(defaultEventType);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [localDetailId, setLocalDetailId] = useState<string | null>(null);

  const activeDetailId = localDetailId || selectedActivityId || null;

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin-security-login-activity', page, search, role, eventType, from, to],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '15' });
      if (search.trim()) params.set('search', search.trim());
      if (role !== 'all') params.set('role', role);
      if (eventType !== 'all') params.set('eventType', eventType);
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const res = await api.get(`/api/admin/security/login-activity?${params.toString()}`);
      return res.data;
    }
  });

  const { data: detailData, isLoading: detailLoading } = useQuery({
    queryKey: ['admin-security-activity-detail', activeDetailId],
    queryFn: async () => {
      const res = await api.get(`/api/admin/security/login-activity/${activeDetailId}`);
      return res.data.data;
    },
    enabled: Boolean(activeDetailId)
  });

  const rows: LoginActivityRecord[] = data?.data ?? [];
  const meta = data?.meta ?? { page: 1, pages: 1, total: 0 };

  const closeModal = () => {
    setLocalDetailId(null);
    onClearSelectedActivity?.();
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Login Activity</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Verified account sign-ins, browser/OS details, and live session status ({meta.total} records).
          </p>
        </div>
        {isFetching && <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />}
      </div>

      {/* Filters */}
      <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email, browser, OS..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
          />
        </div>

        <select
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
        >
          <option value="all">All Roles</option>
          <option value="innovator">Student / Innovator</option>
          <option value="company">Company</option>
          <option value="admin">Admin</option>
        </select>

        <select
          value={eventType}
          onChange={(e) => {
            setEventType(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
        >
          <option value="login_success">Successful Logins</option>
          <option value="login_failed">Failed Logins</option>
          <option value="logout">Logouts</option>
          <option value="session_expired">Session Expired</option>
          <option value="session_revoked">Session Revoked</option>
          <option value="suspicious_login">Suspicious Activity</option>
          <option value="all">All Event Types</option>
        </select>

        <div className="flex gap-2">
          <input
            type="date"
            value={from}
            aria-label="From date"
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
            className="w-1/2 px-2 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
          />
          <input
            type="date"
            value={to}
            aria-label="To date"
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
            className="w-1/2 px-2 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700 dark:text-slate-200 min-w-[900px]">
          <thead className="bg-slate-100 dark:bg-white/5 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 rounded-l-xl">User / Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Time (IST)</th>
              <th className="px-4 py-3">Browser / OS</th>
              <th className="px-4 py-3">Session Status</th>
              <th className="px-4 py-3">Logout Time</th>
              <th className="px-4 py-3 rounded-r-xl text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/5">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="text-center py-10 text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Loading login records...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={9} className="text-center py-10 text-slate-500 dark:text-slate-400">
                  No login activity records match the current filters.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row._id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                  <td className="px-4 py-3">
                    <span className="font-semibold text-slate-900 dark:text-white block">{row.name}</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">{row.email}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getRoleBadgeClass(row.role)}`}>
                      {getRoleDisplayLabel(row.role)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getEventBadgeClass(row.eventType)}`}>
                      {getEventLabel(row.eventType)}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDateIST(row.occurredAt)}</td>
                  <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">{formatTimeIST(row.occurredAt)}</td>
                  <td className="px-4 py-3">
                    <span className="block font-medium text-slate-900 dark:text-white">{row.browser}</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">{row.os}</span>
                  </td>
                  <td className="px-4 py-3">
                    {row.sessionStatus ? (
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getSessionStatusClass(row.sessionStatus)}`}>
                        {row.sessionStatus.replace('_', ' ')}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-[11px] text-slate-500 dark:text-slate-400">
                    {row.logoutAt ? formatDateTimeIST(row.logoutAt) : '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setLocalDetailId(row._id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-white/10 hover:bg-indigo-500/15 text-slate-700 dark:text-slate-200 hover:text-indigo-500 text-[11px] font-semibold transition"
                    >
                      <Eye className="h-3.5 w-3.5" /> View
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between pt-2 text-xs text-slate-500 dark:text-slate-400">
        <span>
          Page <strong className="text-slate-900 dark:text-white">{meta.page}</strong> of{' '}
          <strong className="text-slate-900 dark:text-white">{meta.pages || 1}</strong> ({meta.total} total)
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <button
            type="button"
            disabled={page >= (meta.pages || 1)}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-white/10"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Record Detail Modal */}
      {activeDetailId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/10 pb-3">
              <h4 className="text-base font-bold text-slate-900 dark:text-white">Login Record Details</h4>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close detail modal"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-500"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {detailLoading ? (
              <div className="py-10 text-center text-sm text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Loading details...
              </div>
            ) : !detailData ? (
              <p className="py-6 text-center text-sm text-slate-500">Record not found or expired.</p>
            ) : (
              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">User</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white mt-0.5">{detailData.name}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Email</dt>
                  <dd className="font-semibold text-slate-900 dark:text-white mt-0.5 break-all">{detailData.email}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Role</dt>
                  <dd className="mt-0.5">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getRoleBadgeClass(detailData.role)}`}>
                      {getRoleDisplayLabel(detailData.role)}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Event / Severity</dt>
                  <dd className="mt-0.5 flex gap-1.5 flex-wrap">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getEventBadgeClass(detailData.eventType)}`}>
                      {getEventLabel(detailData.eventType)}
                    </span>
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getSeverityClass(detailData.severity)}`}>
                      {detailData.severity}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Timestamp (IST)</dt>
                  <dd className="font-mono text-slate-900 dark:text-white mt-0.5">{formatDateTimeIST(detailData.occurredAt)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Logout Time (IST)</dt>
                  <dd className="font-mono text-slate-900 dark:text-white mt-0.5">{formatDateTimeIST(detailData.logoutAt)}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Browser / OS</dt>
                  <dd className="text-slate-900 dark:text-white mt-0.5">
                    {detailData.browser} · {detailData.os} ({detailData.deviceType})
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Masked IP</dt>
                  <dd className="font-mono text-slate-900 dark:text-white mt-0.5">{detailData.ipMasked}</dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Session Status</dt>
                  <dd className="mt-0.5">
                    {detailData.sessionStatus ? (
                      <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getSessionStatusClass(detailData.sessionStatus)}`}>
                        {detailData.sessionStatus.replace('_', ' ')}
                      </span>
                    ) : (
                      '—'
                    )}
                  </dd>
                </div>
                {detailData.failureReason && (
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Reason</dt>
                    <dd className="text-amber-600 dark:text-amber-400 font-semibold mt-0.5">
                      {formatReasonLabel(detailData.failureReason)}
                    </dd>
                  </div>
                )}
                {Array.isArray(detailData.suspiciousReasons) && detailData.suspiciousReasons.length > 0 && (
                  <div className="col-span-2">
                    <dt className="text-slate-500 dark:text-slate-400">Suspicious Alerts</dt>
                    <dd className="mt-1 flex flex-wrap gap-1.5">
                      {detailData.suspiciousReasons.map((r: string) => (
                        <span
                          key={r}
                          className="px-2 py-0.5 rounded-full bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/20 text-[10px] font-semibold"
                        >
                          {formatReasonLabel(r)}
                        </span>
                      ))}
                    </dd>
                  </div>
                )}
                {detailData.session?.expiresAt && (
                  <div className="col-span-2 pt-2 border-t border-slate-200 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400">
                    Session ref: <code className="font-mono">{detailData.sessionId}</code> · Expires:{' '}
                    {formatDateTimeIST(detailData.session.expiresAt)}
                  </div>
                )}
              </dl>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
