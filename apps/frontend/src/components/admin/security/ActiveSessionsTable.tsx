/*
 * Purpose: Verified Active Session Management table with individual session revocation and confirmation modal.
 */

'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, ShieldOff, ChevronLeft, ChevronRight, Loader2, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../services/api';
import {
  formatDateTimeIST,
  formatReasonLabel,
  getRoleBadgeClass,
  getRoleDisplayLabel,
  getSessionStatusClass
} from './securityFormat';

interface SessionRow {
  _id: string;
  userId: string;
  userName: string;
  userEmail: string;
  role: string;
  browser: string;
  os: string;
  deviceType: string;
  ipMasked: string;
  status: string;
  startedAt: string;
  lastActivityAt: string;
  expiresAt: string;
  endedAt?: string | null;
  revokeReason?: string;
  isCurrentSession?: boolean;
}

export function ActiveSessionsTable(): JSX.Element {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('active');
  const [role, setRole] = useState('all');
  const [search, setSearch] = useState('');
  const [targetSession, setTargetSession] = useState<SessionRow | null>(null);
  const [revokeReason, setRevokeReason] = useState('revoked_by_admin');
  const [confirmSelf, setConfirmSelf] = useState(false);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin-security-sessions', page, status, role, search],
    queryFn: async () => {
      const params = new URLSearchParams({ page: String(page), limit: '15', status });
      if (role !== 'all') params.set('role', role);
      if (search.trim()) params.set('search', search.trim());
      const res = await api.get(`/api/admin/security/sessions?${params.toString()}`);
      return res.data;
    }
  });

  const revokeMutation = useMutation({
    mutationFn: async (session: SessionRow) => {
      const res = await api.post(`/api/admin/security/sessions/${session._id}/revoke`, {
        reason: revokeReason.trim() || 'revoked_by_admin',
        confirmSelfRevoke: Boolean(session.isCurrentSession && confirmSelf)
      });
      return res.data;
    },
    onSuccess: () => {
      toast.success('Session revoked successfully');
      setTargetSession(null);
      setConfirmSelf(false);
      setRevokeReason('revoked_by_admin');
      void queryClient.invalidateQueries({ queryKey: ['admin-security-sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-security-overview'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-security-login-activity'] });
      void queryClient.invalidateQueries({ queryKey: ['admin-security-audit-logs'] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to revoke session');
    }
  });

  const rows: SessionRow[] = data?.data ?? [];
  const meta = data?.meta ?? { page: 1, pages: 1, total: 0 };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">Session Management</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Real server-verified sessions. Expired, logged-out, and revoked sessions are never shown as active.
          </p>
        </div>
        {isFetching && <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />}
      </div>

      <div className="grid gap-3 grid-cols-1 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search user name, email, browser, OS..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
          />
        </div>

        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
        >
          <option value="active">Active Only</option>
          <option value="logged_out">Logged Out</option>
          <option value="expired">Expired</option>
          <option value="revoked">Revoked</option>
          <option value="all">All Sessions</option>
        </select>

        <select
          value={role}
          onChange={(e) => {
            setRole(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
        >
          <option value="all">All Roles</option>
          <option value="innovator">Student / Innovator</option>
          <option value="company">Company</option>
          <option value="admin">Admin</option>
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700 dark:text-slate-200 min-w-[900px]">
          <thead className="bg-slate-100 dark:bg-white/5 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 rounded-l-xl">Account</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Device / Browser</th>
              <th className="px-4 py-3">Start Time (IST)</th>
              <th className="px-4 py-3">Last Activity (IST)</th>
              <th className="px-4 py-3">Expires (IST)</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 rounded-r-xl text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/5">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="text-center py-10 text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Loading sessions...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-10 text-slate-500 dark:text-slate-400">
                  No sessions found for the selected filter.
                </td>
              </tr>
            ) : (
              rows.map((s) => (
                <tr key={s._id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors">
                  <td className="px-4 py-3">
                    <span className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                      {s.userName}
                      {s.isCurrentSession && (
                        <span className="px-1.5 py-0.5 rounded bg-indigo-500/15 text-indigo-500 text-[9px] font-bold uppercase">
                          You
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">{s.userEmail}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getRoleBadgeClass(s.role)}`}>
                      {getRoleDisplayLabel(s.role)}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="block font-medium text-slate-900 dark:text-white">{s.browser} · {s.os}</span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">{s.ipMasked}</span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">{formatDateTimeIST(s.startedAt)}</td>
                  <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">{formatDateTimeIST(s.lastActivityAt)}</td>
                  <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">{formatDateTimeIST(s.expiresAt)}</td>
                  <td className="px-4 py-3">
                    <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${getSessionStatusClass(s.status)}`}>
                      {s.status.replace('_', ' ')}
                    </span>
                    {s.revokeReason && (
                      <span className="block text-[10px] text-slate-500 mt-0.5">{formatReasonLabel(s.revokeReason)}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {s.status === 'active' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setTargetSession(s);
                          setConfirmSelf(false);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/20 text-[11px] font-semibold transition"
                      >
                        <ShieldOff className="h-3.5 w-3.5" /> Revoke
                      </button>
                    ) : (
                      <span className="text-slate-400 text-[11px]">Ended</span>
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

      {/* Confirmation Modal */}
      {targetSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-red-500">
              <AlertTriangle className="h-5 w-5" />
              <h4 className="text-base font-bold text-slate-900 dark:text-white">Confirm Session Revocation</h4>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              This will immediately terminate the session for{' '}
              <strong>{targetSession.userName}</strong> ({targetSession.userEmail}) on{' '}
              <strong>{targetSession.browser} / {targetSession.os}</strong>. The user will need to sign in again.
            </p>

            <div>
              <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mb-1">
                Audit Reason
              </label>
              <input
                type="text"
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
              />
            </div>

            {targetSession.isCurrentSession && (
              <label className="flex items-start gap-2 rounded-xl bg-amber-500/10 border border-amber-500/20 p-3 text-xs text-amber-700 dark:text-amber-300">
                <input
                  type="checkbox"
                  checked={confirmSelf}
                  onChange={(e) => setConfirmSelf(e.target.checked)}
                  className="mt-0.5 rounded"
                />
                <span>I understand this is my current admin session and revoking it will sign me out immediately.</span>
              </label>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setTargetSession(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={revokeMutation.isPending || Boolean(targetSession.isCurrentSession && !confirmSelf)}
                onClick={() => revokeMutation.mutate(targetSession)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-red-600 hover:bg-red-700 text-white disabled:opacity-50"
              >
                {revokeMutation.isPending ? 'Revoking...' : 'Revoke Session'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
