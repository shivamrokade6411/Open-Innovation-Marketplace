/*
 * Purpose: Main Admin Security Center tab container integrating Overview, Login Activity,
 * Session Management, Security Events, Audit Logs, and real-time Socket.IO refreshes.
 */

'use client';

import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, ListChecks, MonitorSmartphone, ShieldAlert, History, RefreshCw } from 'lucide-react';
import { api } from '../../../services/api';
import { useSocket } from '../../../hooks/useSocket';
import { SecurityOverviewCards, type SecurityOverviewData } from './SecurityOverviewCards';
import { LoginActivityTable } from './LoginActivityTable';
import { ActiveSessionsTable } from './ActiveSessionsTable';
import { SecurityEventsTable } from './SecurityEventsTable';
import { AuditLogsTable } from './AuditLogsTable';

type SubTab = 'login-activity' | 'sessions' | 'events' | 'audit';

export function SecurityCenterTab({
  initialActivityId,
  onClearInitialActivityId
}: {
  initialActivityId?: string | null;
  onClearInitialActivityId?: () => void;
}): JSX.Element {
  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState<SubTab>('login-activity');
  const socket = useSocket('/notifications', true);

  const {
    data: overview,
    isLoading: overviewLoading,
    refetch: refetchOverview,
    isFetching: overviewFetching
  } = useQuery<SecurityOverviewData>({
    queryKey: ['admin-security-overview'],
    queryFn: async () => {
      const res = await api.get('/api/admin/security/overview');
      return res.data.data;
    },
    refetchInterval: 60_000
  });

  // Switch straight to Login Activity if opened via a notification deep-link
  useEffect(() => {
    if (initialActivityId) {
      setSubTab('login-activity');
    }
  }, [initialActivityId]);

  // Real-time refresh when a login or suspicious-login alert arrives over Socket.IO
  useEffect(() => {
    if (!socket) return;
    const handleNewNotification = (notif: any) => {
      const kind = notif?.data?.kind;
      if (kind === 'security_login' || kind === 'security_login_alert') {
        void queryClient.invalidateQueries({ queryKey: ['admin-security-overview'] });
        void queryClient.invalidateQueries({ queryKey: ['admin-security-login-activity'] });
        void queryClient.invalidateQueries({ queryKey: ['admin-security-sessions'] });
        void queryClient.invalidateQueries({ queryKey: ['admin-security-events'] });
      }
    };
    socket.on('new_notification', handleNewNotification);
    return () => {
      socket.off('new_notification', handleNewNotification);
    };
  }, [socket, queryClient]);

  const handleManualRefresh = () => {
    void refetchOverview();
    void queryClient.invalidateQueries({ queryKey: ['admin-security-login-activity'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-security-sessions'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-security-events'] });
    void queryClient.invalidateQueries({ queryKey: ['admin-security-audit-logs'] });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-emerald-500" /> Security Center
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time account login monitoring, verified session management, and suspicious activity alerts.
          </p>
        </div>

        <button
          type="button"
          onClick={handleManualRefresh}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 transition"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${overviewFetching ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </div>

      {/* Section A: Security Overview */}
      <SecurityOverviewCards data={overview} isLoading={overviewLoading} />

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-white/10 pb-3">
        {[
          { id: 'login-activity' as SubTab, label: 'Login Activity', icon: ListChecks },
          { id: 'sessions' as SubTab, label: 'Active Sessions', icon: MonitorSmartphone },
          { id: 'events' as SubTab, label: 'Security Events', icon: ShieldAlert },
          { id: 'audit' as SubTab, label: 'Audit Logs', icon: History }
        ].map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition ${
                active
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {item.label}
            </button>
          );
        })}
      </div>

      {subTab === 'login-activity' && (
        <LoginActivityTable
          selectedActivityId={initialActivityId}
          onClearSelectedActivity={onClearInitialActivityId}
        />
      )}
      {subTab === 'sessions' && <ActiveSessionsTable />}
      {subTab === 'events' && <SecurityEventsTable />}
      {subTab === 'audit' && <AuditLogsTable />}
    </div>
  );
}
