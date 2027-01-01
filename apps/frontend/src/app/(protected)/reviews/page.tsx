'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, ExternalLink, Loader2 } from 'lucide-react';
import { api } from '../../../services/api';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';

export default function AssignedReviewsPage(): JSX.Element {
  const [selectedChallengeId, setSelectedChallengeId] = useState<string | null>(null);

  const { data: challenges = [], isLoading, error } = useQuery({
    queryKey: ['assigned-review-challenges'],
    queryFn: async () => {
      const res = await api.get('/api/challenges/my/assigned-reviews');
      return res.data?.data ?? [];
    }
  });

  const { data: submissions = [], isLoading: loadingSubs } = useQuery({
    queryKey: ['assigned-review-submissions', selectedChallengeId],
    queryFn: async () => {
      const res = await api.get(`/api/challenges/${selectedChallengeId}/submissions`);
      return res.data?.data ?? [];
    },
    enabled: Boolean(selectedChallengeId)
  });

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <h1 className="flex items-center gap-3 text-3xl font-bold text-slate-900 dark:text-white">
          <ClipboardCheck className="h-8 w-8 text-indigo-500" /> Assigned Reviews
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Challenges you are authorized to review. Evaluate assigned submissions using the 100-mark rubric and save permanent feedback.
        </p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        </div>
      ) : error ? (
        <Card className="p-8 text-center text-red-500">Failed to load assigned review challenges.</Card>
      ) : challenges.length === 0 ? (
        <Card className="border border-slate-200 dark:border-white/10 p-12 text-center">
          <ClipboardCheck className="mx-auto h-10 w-10 text-slate-400" />
          <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">No assigned challenges yet</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            When an organizer assigns your email address as a reviewer, the challenge and its submissions will appear here.
          </p>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <div className="space-y-3">
            {challenges.map((challenge: any) => {
              const isSelected = selectedChallengeId === challenge._id;
              return (
                <button
                  key={challenge._id}
                  type="button"
                  onClick={() => setSelectedChallengeId(challenge._id)}
                  className={`w-full rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : 'border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/50 hover:border-indigo-500/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase text-indigo-500">{challenge.category}</span>
                    <span className="rounded-full bg-slate-200 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:text-slate-300">
                      {challenge.status}
                    </span>
                  </div>
                  <h2 className="mt-1.5 font-bold text-slate-900 dark:text-white">{challenge.title}</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {challenge.companyId?.companyName ?? 'Organizer'} · Deadline: {new Date(challenge.deadline).toLocaleDateString()}
                  </p>
                </button>
              );
            })}
          </div>

          <Card className="border border-slate-200 dark:border-white/10 p-6">
            {!selectedChallengeId ? (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center text-center text-sm text-slate-500">
                Select an assigned challenge on the left to inspect and evaluate its submissions.
              </div>
            ) : loadingSubs ? (
              <div className="flex justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
              </div>
            ) : submissions.length === 0 ? (
              <div className="py-16 text-center text-sm text-slate-500">
                No submissions received for this challenge yet.
              </div>
            ) : (
              <div className="space-y-3">
                <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                  Submissions ({submissions.length})
                </h2>
                {submissions.map((sub: any) => (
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
                    <Button size="sm" asChild>
                      <Link href={`/submissions/${sub._id}/evaluate`}>
                        Evaluate <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </main>
  );
}
