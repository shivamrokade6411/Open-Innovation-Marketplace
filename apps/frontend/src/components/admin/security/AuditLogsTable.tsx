/*
 * Purpose: Immutable Admin Audit Log viewer for Security Center administrative actions.
 */

'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { api } from '../../../services/api';
import { formatDateTimeIST, formatReasonLabel } from './securityFormat';

export function AuditLogsTable(): JSX.Element {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useQuery({
    queryKey: ['admin-security-audit-logs', page],
    queryFn: async () => {
      const res = await api.get(`/api/admin/security/audit-logs?page=${page}&limit=20`);
      return res.data;
    }
  });

  const rows = data?.data ?? [];
  const meta = data?.meta ?? { page: 1, pages: 1, total: 0 };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-5 sm:p-6 space-y-5">
      <div>
        <h3 className="text-lg font-bold text-slate-900 dark:text-white">Admin Action Audit Logs</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Immutable trail of sensitive administrative Security Center actions (retained for 180 days).
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-700 dark:text-slate-200 min-w-[700px]">
          <thead className="bg-slate-100 dark:bg-white/5 text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
            <tr>
              <th className="px-4 py-3 rounded-l-xl">Timestamp (IST)</th>
              <th className="px-4 py-3">Admin Email</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Target</th>
              <th className="px-4 py-3 rounded-r-xl">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-white/5">
            {isLoading ? (
              <tr>
                <td colSpan={5} className="text-center py-10 text-slate-500">
                  <Loader2 className="h-5 w-5 animate-spin inline mr-2" /> Loading audit logs...
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={5} className="text-center py-10 text-slate-500 dark:text-slate-400">
                  No administrative audit actions recorded yet.
                </td>
              </tr>
            ) : (
              rows.map((log: any) => (
                <tr key={log._id} className="hover:bg-slate-50 dark:hover:bg-white/[0.03]">
                  <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                    {formatDateTimeIST(log.occurredAt)}
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">{log.adminEmail}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[10px] font-bold uppercase">
                      {formatReasonLabel(log.action)}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    {log.targetType}: {log.targetId || '—'}
                  </td>
                  <td className="px-4 py-3 text-[11px] text-slate-500 dark:text-slate-400">
                    {log.metadata?.reason ? `Reason: ${formatReasonLabel(String(log.metadata.reason))}` : '—'}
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
