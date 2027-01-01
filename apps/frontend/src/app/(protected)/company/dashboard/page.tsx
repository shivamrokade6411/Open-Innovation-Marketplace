'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import {
  Briefcase,
  CheckCircle,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Plus,
  Users
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../../services/api';
import { useSocket } from '../../../../hooks/useSocket';
import { selectIsAuthenticated } from '../../../../store/authSlice';
import { Button } from '../../../../components/ui/Button';

export default function CompanyDashboard(): JSX.Element {
  const queryClient = useQueryClient();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const notifSocket = useSocket('/notifications', isAuthenticated);
  const [selectedChallengeId, setSelectedChallengeId] = useState<string | null>(null);
  const [reviewerEmailInput, setReviewerEmailInput] = useState('');

  useEffect(() => {
    if (!notifSocket) return;
    const onNotif = (notif: { type?: string; title?: string }) => {
      if (notif?.type === 'submission') {
        void queryClient.invalidateQueries({ queryKey: ['company-dashboard'] });
        if (selectedChallengeId) {
          void queryClient.invalidateQueries({ queryKey: ['company-challenge-submissions', selectedChallengeId] });
        }
      }
    };
    notifSocket.on('new_notification', onNotif);
    return () => {
      notifSocket.off('new_notification', onNotif);
    };
  }, [notifSocket, queryClient, selectedChallengeId]);

  const { data: response, isLoading, error } = useQuery({
    queryKey: ['company-dashboard'],
    queryFn: async () => {
      const res = await api.get('/api/dashboards/company');
      return res.data.data;
    }
  });

  const { data: challengeSubs = [], isLoading: loadingSubs } = useQuery({
    queryKey: ['company-challenge-submissions', selectedChallengeId],
    queryFn: async () => {
      const res = await api.get(`/api/challenges/${selectedChallengeId}/submissions`);
      return res.data?.data ?? [];
    },
    enabled: Boolean(selectedChallengeId)
  });

  const statusMutation = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: 'publish' | 'close' }) => {
      const res = await api.post(`/api/challenges/${id}/${action}`, {});
      return res.data;
    },
    onSuccess: (_data, vars) => {
      toast.success(vars.action === 'publish' ? 'Challenge published!' : 'Challenge closed for review!');
      void queryClient.invalidateQueries({ queryKey: ['company-dashboard'] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to update challenge status.');
    }
  });

  const assignReviewersMutation = useMutation({
    mutationFn: async ({ id, emails }: { id: string; emails: string[] }) => {
      const res = await api.put(`/api/challenges/${id}/reviewers`, { reviewerEmails: emails });
      return res.data;
    },
    onSuccess: () => {
      toast.success('Assigned reviewers updated!');
      setReviewerEmailInput('');
      void queryClient.invalidateQueries({ queryKey: ['company-dashboard'] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to assign reviewers.');
    }
  });

  if (isLoading) {
    return (
      <div className="flex h-[70vh] items-center justify-center">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
      </div>
    );
  }

  if (error || !response) {
    return (
      <div className="flex h-[70vh] items-center justify-center px-4 text-center text-red-500">
        Failed to load organizer dashboard statistics.
      </div>
    );
  }

  const { company, metrics, recentChallenges = [] } = response;

  const cards = [
    { label: 'Published Challenges', value: `${metrics.activeChallenges}/${metrics.totalChallenges}`, icon: Briefcase, color: 'text-indigo-500 bg-indigo-500/10' },
    { label: 'Total Submissions', value: metrics.totalSubmissions, icon: Users, color: 'text-purple-500 bg-purple-500/10' },
    { label: 'Pending Reviews', value: metrics.pendingReviews ?? 0, icon: Clock, color: 'text-amber-500 bg-amber-500/10' },
    { label: 'Shortlisted Projects', value: metrics.shortlistedSubmissions ?? 0, icon: CheckCircle, color: 'text-emerald-500 bg-emerald-500/10' },
    { label: 'Completed Evaluations', value: metrics.completedEvaluations ?? 0, icon: ClipboardCheck, color: 'text-cyan-500 bg-cyan-500/10' }
  ];

  return (
    <div className="space-y-8 p-1">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white">
            {company?.companyName ? `${company.companyName} Dashboard` : 'Organizer Dashboard'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Manage published challenges, assign authorized reviewers, and evaluate student submissions.
          </p>
        </div>
        <Button asChild>
          <Link href="/company/challenges/new">
            <Plus className="h-4 w-4" /> Create Challenge
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        {cards.map((card) => (
          <div
            key={card.label}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-5"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {card.label}
              </span>
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.color}`}>
                <card.icon className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-3 text-3xl font-black text-slate-900 dark:text-white">{card.value}</div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-6">
        <h2 className="mb-4 text-lg font-bold text-slate-900 dark:text-white">Your Challenges</h2>
        {recentChallenges.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            You have not posted any challenges yet. Create your first technical challenge to start receiving student submissions.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-white/10 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 pr-4">Challenge</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Submissions</th>
                  <th className="px-4 py-3">Deadline</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                {recentChallenges.map((challenge: any) => (
                  <tr key={challenge._id}>
                    <td className="py-3.5 pr-4 font-semibold text-slate-900 dark:text-white">
                      <Link href={`/challenges/${challenge.slug ?? challenge._id}`} className="hover:text-indigo-500 hover:underline">
                        {challenge.title}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                          challenge.status === 'active'
                            ? 'bg-emerald-500/10 text-emerald-500'
                            : challenge.status === 'draft'
                            ? 'bg-amber-500/10 text-amber-500'
                            : 'bg-slate-500/15 text-slate-400'
                        }`}
                      >
                        {challenge.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-semibold">{challenge.submissions}</td>
                    <td className="px-4 py-3.5 text-slate-500 dark:text-slate-400">
                      {new Date(challenge.deadline).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 pl-4">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {challenge.status === 'draft' && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Publish "${challenge.title}" to open marketplace?`)) {
                                statusMutation.mutate({ id: challenge._id, action: 'publish' });
                              }
                            }}
                            className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-500 hover:bg-emerald-500/25"
                          >
                            Publish
                          </button>
                        )}
                        {challenge.status === 'active' && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Close "${challenge.title}" for submissions and move to review?`)) {
                                statusMutation.mutate({ id: challenge._id, action: 'close' });
                              }
                            }}
                            className="rounded-lg bg-amber-500/15 px-3 py-1.5 text-xs font-semibold text-amber-500 hover:bg-amber-500/25"
                          >
                            Close
                          </button>
                        )}
                        <Link
                          href={`/company/challenges/${challenge._id}/edit`}
                          className="rounded-lg bg-slate-500/15 px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-500/25"
                        >
                          Edit
                        </Link>
                        <button
                          type="button"
                          onClick={() => setSelectedChallengeId(challenge._id)}
                          className="rounded-lg bg-indigo-500/15 px-3 py-1.5 text-xs font-semibold text-indigo-500 hover:bg-indigo-500/25"
                        >
                          Review Submissions
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedChallengeId && (
        <div className="space-y-4 rounded-2xl border border-indigo-500/30 bg-white dark:bg-slate-900/60 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">Submissions & Reviewer Assignment</h3>
            <button
              type="button"
              onClick={() => setSelectedChallengeId(null)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Close Panel
            </button>
          </div>

          {(() => {
            const selectedChallenge = recentChallenges.find((c: any) => c._id === selectedChallengeId);
            const currentReviewers: Array<{ _id?: string; id?: string; name?: string; email: string }> =
              Array.isArray(selectedChallenge?.assignedReviewers) ? selectedChallenge.assignedReviewers : [];
            const currentEmails = currentReviewers.map((r) => String(r.email ?? '').toLowerCase()).filter(Boolean);
            return (
              <div className="space-y-3">
                {currentReviewers.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500">Assigned reviewers:</span>
                    {currentReviewers.map((rev) => (
                      <span
                        key={rev._id ?? rev.id ?? rev.email}
                        className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-500"
                      >
                        {rev.name ? `${rev.name} (${rev.email})` : rev.email}
                        <button
                          type="button"
                          aria-label={`Remove ${rev.email}`}
                          onClick={() => {
                            const next = currentEmails.filter((e) => e !== String(rev.email).toLowerCase());
                            assignReviewersMutation.mutate({ id: selectedChallengeId, emails: next });
                          }}
                          className="ml-0.5 text-indigo-400 hover:text-red-500"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={reviewerEmailInput}
                    onChange={(e) => setReviewerEmailInput(e.target.value)}
                    placeholder="Add reviewer email(s), comma-separated..."
                    className="flex-1 min-w-[240px] rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                  <Button
                    size="sm"
                    loading={assignReviewersMutation.isPending}
                    onClick={() => {
                      const newEmails = reviewerEmailInput.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
                      if (newEmails.length === 0) {
                        toast.error('Enter at least one reviewer email address.');
                        return;
                      }
                      const merged = Array.from(new Set([...currentEmails, ...newEmails]));
                      assignReviewersMutation.mutate({ id: selectedChallengeId, emails: merged });
                    }}
                  >
                    Add Reviewers
                  </Button>
                </div>
              </div>
            );
          })()}

          {loadingSubs ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading submissions...</p>
          ) : challengeSubs.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No submissions received for this challenge yet.</p>
          ) : (
            <div className="space-y-2">
              {challengeSubs.map((sub: any) => (
                <div
                  key={sub._id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] p-4"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{sub.title}</div>
                    <div className="text-xs text-slate-500">
                      By {sub.userId?.name ?? 'Student'} · Status: <strong className="uppercase">{sub.status}</strong> · Score: {sub.score ?? 0}/100
                    </div>
                  </div>
                  <Button variant="outline" size="sm" asChild>
                    <Link href={`/submissions/${sub._id}/evaluate`}>
                      Evaluate <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
