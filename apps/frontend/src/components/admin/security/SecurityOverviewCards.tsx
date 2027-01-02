/*
 * Purpose: Security Overview KPI cards for the Admin Security Center.
 */

'use client';

import { Users, LogIn, Activity, ShieldAlert, AlertTriangle } from 'lucide-react';

export interface SecurityOverviewData {
  totalRegisteredAccounts: number;
  successfulLoginsToday: number;
  activeSessions: number;
  failedLoginAttemptsToday: number;
  failedLoginAttemptsTotal: number;
  suspiciousEventsToday: number;
  suspiciousEventsTotal: number;
  retentionDays?: number;
  thresholds?: {
    failedAttemptThreshold: number;
    failedWindowMinutes: number;
    suspiciousConcurrentSessions: number;
  };
}

export function SecurityOverviewCards({
  data,
  isLoading
}: {
  data?: SecurityOverviewData;
  isLoading: boolean;
}): JSX.Element {
  const cards = [
    {
      label: 'Registered Accounts',
      value: data?.totalRegisteredAccounts ?? 0,
      sub: 'Total platform users',
      icon: Users,
      color: 'text-indigo-500',
      ring: 'bg-indigo-500/10'
    },
    {
      label: 'Logins Today (IST)',
      value: data?.successfulLoginsToday ?? 0,
      sub: 'Successful sign-ins',
      icon: LogIn,
      color: 'text-emerald-500',
      ring: 'bg-emerald-500/10'
    },
    {
      label: 'Active Sessions',
      value: data?.activeSessions ?? 0,
      sub: 'Verified unexpired sessions',
      icon: Activity,
      color: 'text-cyan-500',
      ring: 'bg-cyan-500/10'
    },
    {
      label: 'Failed Attempts',
      value: data?.failedLoginAttemptsToday ?? 0,
      sub: `${data?.failedLoginAttemptsTotal ?? 0} total in retention`,
      icon: AlertTriangle,
      color: 'text-amber-500',
      ring: 'bg-amber-500/10'
    },
    {
      label: 'Suspicious Events',
      value: data?.suspiciousEventsToday ?? 0,
      sub: `${data?.suspiciousEventsTotal ?? 0} total alerts`,
      icon: ShieldAlert,
      color: 'text-red-500',
      ring: 'bg-red-500/10'
    }
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-5 flex flex-col justify-between gap-3 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <span className={`p-2 rounded-xl ${card.ring}`}>
                  <Icon className={`h-4 w-4 ${card.color}`} />
                </span>
              </div>
              <div>
                <div className="text-3xl font-black text-slate-900 dark:text-white">
                  {isLoading ? '—' : card.value}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{card.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {data && (
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-white/[0.03] px-4 py-3 text-xs text-slate-600 dark:text-slate-400 flex flex-wrap gap-x-6 gap-y-1">
          <span>
            Log retention policy: <strong className="text-slate-900 dark:text-white">{data.retentionDays ?? 90} days</strong>
          </span>
          {data.thresholds && (
            <>
              <span>
                Alert threshold:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {data.thresholds.failedAttemptThreshold} failed attempts / {data.thresholds.failedWindowMinutes} min
                </strong>
              </span>
              <span>
                Concurrent session alert:{' '}
                <strong className="text-slate-900 dark:text-white">
                  ≥ {data.thresholds.suspiciousConcurrentSessions} active sessions
                </strong>
              </span>
            </>
          )}
          <span>All timestamps displayed in IST (Asia/Kolkata)</span>
        </div>
      )}
    </div>
  );
}
