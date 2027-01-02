/*
 * Purpose: Security Events feed covering login_success, login_failed, logout,
 * session_expired, session_revoked, and suspicious_login alerts.
 */

'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Loader2, Search } from 'lucide-react';
import { api } from '../../../services/api';
import {
  formatDateTimeIST,
  formatReasonLabel,
  getEventBadgeClass,
  getEventLabel,
  getRoleBadgeClass,
  getRoleDisplayLabel,
  getSeverityClass
} from './securityFormat';

export function SecurityEventsTable(): JSX.Element {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [eventType, setEventType] = useState('all');
  const [severity, setSeverity] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-security-events', page, search, eventType, severity, from, to],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (search.trim()) params.set('search', search.trim());
      if (eventType !== 'all') params.set('eventType', eventType);
      if (severity !== 'all') params.set('severity', severity);
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const res = await api.get(`/api/admin/security/events?${params.toString()}`);
      return res.data;
    }
  });

  const rows = data?.data ?? [];
  const meta = data?.meta ?? { page: 1, pages: 1, total: 0 };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-5 sm:p-6 space-y-5">
      <div>
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Security Events</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Complete chronological stream of login successes, failures, logouts, expirations, revocations, and suspicious alerts.
        </p>
      </div>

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
            placeholder="Search user or email..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
          />
        </div>
        <select
          value={eventType}
          onChange={(e) => {
            setEventType(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
        >
          <option value="all">All Events</option>
          <option value="suspicious_login">Suspicious Alerts</option>
          <option value="login_failed">Failed Logins</option>
          <option value="login_success">Successful Logins</option>
          <option value="logout">Logouts</option>
          <option value="session_revoked">Session Revocations</option>
          <option value="session_expired">Session Expirations</option>
        </select>
        <select
          value={severity}
          onChange={(e) => {
            setSeverity(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
        >
          <option value="all">All Severities</option>
          <option value="critical">Critical</option>
          <option value="warning">Warning</option>
          <option value="info">Info</option>
        </select>
        <div className="flex gap-2">
          <input
            type="date"
            value={from}
            aria-label="Events from date"
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
            className="w-1/2 px-2 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
          />
          <input
            type="date"
            value={to}
            aria-label="Events to date"
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
            className="w-1/2 px-2 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700 dark:text-slate-200 min-w-[820px]">
          <thead className="bg-slate-100 dark:bg-white/5 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 rounded-l-xl">Timestamp (IST)</th>
              <th className="px-4 py-3">Event</th>
              <th className="px-4 py-3">Severity</th>
              <th className="px-4 py-3">Account</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3 rounded-r-xl">Details / Alerts</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/5">
            {isLoading ? (
              <tr>
                <td colSpan={6} className="text-center py-10 text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Loading events...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="text-center py-10 text-slate-500 dark:text-slate-400">
                  No security events recorded for this filter.
                </td>
              </tr>
            ) : (
              rows.map((ev: any) => (
                <tr key={ev._id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                  <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                    {formatDateTimeIST(ev.occurredAt)}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getEventBadgeClass(ev.eventType)}`}>
                      {getEventLabel(ev.eventType)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getSeverityClass(ev.severity)}`}>
                      {ev.severity}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-semibold text-slate-900 dark:text-white block">{ev.name}</span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">{ev.email}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getRoleBadgeClass(ev.role)}`}>
                      {getRoleDisplayLabel(ev.role)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[11px] text-slate-600 dark:text-slate-300">
                    <div>{ev.browser} · {ev.os} · {ev.ipMasked}</div>
                    {ev.failureReason && (
                      <div className="text-amber-600 dark:text-amber-400 mt-0.5">
                        {formatReasonLabel(ev.failureReason)}
                      </div>
                    )}
                    {Array.isArray(ev.suspiciousReasons) && ev.suspiciousReasons.length > 0 && (
                      <div className="text-red-600 dark:text-red-400 font-semibold mt-0.5">
                        {ev.suspiciousReasons.map((r: string) => formatReasonLabel(r)).join(', ')}
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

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
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </button>
          <button
            type="button"
            disabled={page >= (meta.pages || 1)}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-white/10 disabled:opacity-40"
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
