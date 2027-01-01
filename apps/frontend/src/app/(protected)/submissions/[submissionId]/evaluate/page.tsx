'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Award, Clock, FileText, Globe, Loader2, Shield, Video } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { api } from '../../../../../services/api';
import { selectCurrentUser } from '../../../../../store/authSlice';
import { Badge } from '../../../../../components/ui/Badge';
import { Button } from '../../../../../components/ui/Button';
import { Card } from '../../../../../components/ui/Card';

const RUBRIC = [
  { key: 'problem', label: 'Problem Understanding', max: 20 },
  { key: 'technical', label: 'Technical Implementation', max: 25 },
  { key: 'innovation', label: 'Innovation', max: 20 },
  { key: 'usability', label: 'Usability and Testing', max: 15 },
  { key: 'docs', label: 'Documentation and Demo', max: 20 }
] as const;

export default function EvaluateSubmissionPage(): JSX.Element {
  const { submissionId } = useParams() as { submissionId: string };
  const router = useRouter();
  const queryClient = useQueryClient();
  const currentUser = useSelector(selectCurrentUser);
  const canAwardWinner = currentUser?.role === 'company' || currentUser?.role === 'admin';

  // Direct marks out of 20 / 25 / 20 / 15 / 20 (Total = 100)
  const [marks, setMarks] = useState({
    problem: 16,
    technical: 20,
    innovation: 16,
    usability: 12,
    docs: 16
  });
  const [comments, setComments] = useState('');
  const [statusNotes, setStatusNotes] = useState('');

  const totalMarks = marks.problem + marks.technical + marks.innovation + marks.usability + marks.docs;

  const { data: detailData, isLoading, error } = useQuery({
    queryKey: ['submission-evaluation', submissionId],
    queryFn: async () => {
      const [subRes, reviewsRes, auditRes] = await Promise.all([
        api.get(`/api/submissions/${submissionId}`),
        api.get(`/api/submissions/${submissionId}/reviews`),
        api.get(`/api/submissions/${submissionId}/audit-trail`)
      ]);
      return {
        submission: subRes.data?.data,
        reviews: reviewsRes.data?.data ?? [],
        auditTrail: auditRes.data?.data ?? []
      };
    },
    enabled: Boolean(submissionId)
  });

  const submitReviewMutation = useMutation({
    mutationFn: async () => {
      // Convert marks directly to 0-100 scale expected by the backend weighted formula (20/25/20/15/20)
      const res = await api.post(`/api/submissions/${submissionId}/reviews`, {
        scoreProblemUnderstanding: Math.round((marks.problem / 20) * 100 * 10) / 10,
        scoreTechnical: Math.round((marks.technical / 25) * 100 * 10) / 10,
        scoreInnovation: Math.round((marks.innovation / 20) * 100 * 10) / 10,
        scoreUsabilityTesting: Math.round((marks.usability / 15) * 100 * 10) / 10,
        scoreDocumentationDemo: Math.round((marks.docs / 20) * 100 * 10) / 10,
        comments: comments.trim()
      });
      return res.data?.data;
    },
    onSuccess: () => {
      toast.success('Evaluation saved permanently!');
      setComments('');
      void queryClient.invalidateQueries({ queryKey: ['submission-evaluation', submissionId] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to save evaluation.');
    }
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (action: 'underReview' | 'shortlisted' | 'finalist' | 'rejected' | 'winner' | 'runner_up') => {
      const res = await api.post(`/api/submissions/${submissionId}/status`, {
        action,
        notes: statusNotes.trim() || `Status updated to ${action}`
      });
      return res.data?.data;
    },
    onSuccess: () => {
      toast.success('Submission status updated!');
      setStatusNotes('');
      void queryClient.invalidateQueries({ queryKey: ['submission-evaluation', submissionId] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message ?? 'Failed to update status.');
    }
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  const submission = detailData?.submission;
  const reviews = detailData?.reviews ?? [];
  const auditTrail = detailData?.auditTrail ?? [];

  if (error || !submission) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Access Denied or Not Found</h1>
        <p className="mt-2 text-sm text-slate-500">
          Only the challenge organizer, assigned reviewers, or admins can evaluate this submission.
        </p>
        <div className="mt-6">
          <Button asChild><Link href="/reviews">Back to Assigned Reviews</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <button
        type="button"
        onClick={() => router.back()}
        className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-indigo-500"
      >
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-white/10 pb-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={submission.status === 'winner' ? 'success' : submission.status === 'rejected' ? 'danger' : 'primary'}>
              {submission.status}
            </Badge>
            <span className="text-xs font-semibold text-slate-500">
              Current Average: {submission.score ?? 0}/100
            </span>
          </div>
          <h1 className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">Evaluate: {submission.title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            By {submission.userId?.name ?? 'Student'} · Challenge: {submission.challengeId?.title ?? ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {submission.githubUrl && (
            <a href={submission.githubUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs font-semibold hover:border-indigo-500">
              GitHub <Globe className="h-3.5 w-3.5" />
            </a>
          )}
          {submission.solutionUrl && (
            <a href={submission.solutionUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-500">
              Live Demo <Globe className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
        <div className="space-y-6">
          <Card className="border border-slate-200 dark:border-white/10 p-6 space-y-4 text-sm">
            {submission.problemUnderstanding && (
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Problem Understanding</h2>
                <p className="mt-1 whitespace-pre-line text-slate-700 dark:text-slate-300">{submission.problemUnderstanding}</p>
              </div>
            )}
            {submission.proposedSolution && (
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Proposed Solution</h2>
                <p className="mt-1 whitespace-pre-line text-slate-700 dark:text-slate-300">{submission.proposedSolution}</p>
              </div>
            )}
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Overview</h2>
              <p className="mt-1 whitespace-pre-line text-slate-700 dark:text-slate-300">{submission.description}</p>
            </div>
            {Array.isArray(submission.techStack) && submission.techStack.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2">
                {submission.techStack.map((t: string) => (
                  <span key={t} className="rounded-lg bg-slate-100 dark:bg-white/10 px-2.5 py-1 text-xs">{t}</span>
                ))}
              </div>
            )}
            <div className="flex flex-wrap gap-3 pt-2">
              {submission.pdfUrl && (
                <a href={submission.pdfUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 px-3 py-1.5 text-xs font-semibold">
                  <FileText className="h-3.5 w-3.5" /> Documentation / PDF
                </a>
              )}
              {submission.videoUrl && (
                <a href={submission.videoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-white/15 px-3 py-1.5 text-xs font-semibold">
                  <Video className="h-3.5 w-3.5" /> Demo Video
                </a>
              )}
            </div>
          </Card>

          <Card className="border border-slate-200 dark:border-white/10 p-6 space-y-3">
            <h2 className="font-bold text-slate-900 dark:text-white">Saved Evaluations ({reviews.length})</h2>
            {reviews.length === 0 ? (
              <p className="text-xs text-slate-500">No evaluations saved yet.</p>
            ) : (
              reviews.map((rev: any) => (
                <div key={rev._id} className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] p-4 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 dark:text-white">{rev.judgeId?.name ?? 'Reviewer'}</span>
                    <span className="text-sm font-black text-indigo-500">{rev.weightedScore}/100</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    <div>Problem: <strong>{Math.round(((rev.scoreProblemUnderstanding ?? rev.scoreImpact ?? 0) * 20) / 100 * 10) / 10}/20</strong></div>
                    <div>Tech: <strong>{Math.round(((rev.scoreTechnical ?? 0) * 25) / 100 * 10) / 10}/25</strong></div>
                    <div>Innov: <strong>{Math.round(((rev.scoreInnovation ?? 0) * 20) / 100 * 10) / 10}/20</strong></div>
                    <div>Usab: <strong>{Math.round(((rev.scoreUsabilityTesting ?? rev.scoreFeasibility ?? 0) * 15) / 100 * 10) / 10}/15</strong></div>
                    <div>Docs: <strong>{Math.round(((rev.scoreDocumentationDemo ?? rev.scorePresentation ?? 0) * 20) / 100 * 10) / 10}/20</strong></div>
                  </div>
                  {rev.comments && <p className="text-slate-600 dark:text-slate-300">{rev.comments}</p>}
                  {Array.isArray(rev.history) && rev.history.length > 0 && (
                    <p className="text-[11px] text-slate-400">Revisions saved: {rev.history.length}</p>
                  )}
                </div>
              ))
            )}
          </Card>

          <Card className="border border-slate-200 dark:border-white/10 p-6 space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Clock className="h-4 w-4 text-indigo-500" /> Evaluation Audit Trail
            </h2>
            {auditTrail.length === 0 ? (
              <p className="text-xs text-slate-500">No actions recorded yet.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {auditTrail.map((entry: any) => (
                  <div key={entry._id} className="border-b border-slate-100 dark:border-white/5 pb-2">
                    <span className="font-semibold text-indigo-500 uppercase">{entry.action}</span> · {entry.userId?.name ?? 'Reviewer'}
                    {entry.notes && <p className="text-slate-600 dark:text-slate-300 mt-0.5">{entry.notes}</p>}
                    <span className="text-[10px] text-slate-400">{new Date(entry.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="border border-slate-200 dark:border-white/10 p-6 space-y-4">
            <h2 className="flex items-center gap-2 font-bold text-slate-900 dark:text-white">
              <Award className="h-5 w-5 text-indigo-500" /> 100-Mark Scoring Rubric
            </h2>

            {RUBRIC.map((item) => (
              <div key={item.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-600 dark:text-slate-300">{item.label}</span>
                  <span className="font-bold text-slate-900 dark:text-white">{marks[item.key]} / {item.max}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={item.max}
                  step={0.5}
                  value={marks[item.key]}
                  onChange={(e) => setMarks({ ...marks, [item.key]: Number(e.target.value) })}
                  className="w-full accent-indigo-600"
                />
              </div>
            ))}

            <div className="flex items-center justify-between border-t border-slate-200 dark:border-white/10 pt-3">
              <span className="text-sm font-semibold">Total Score</span>
              <span className="text-2xl font-black text-indigo-500">{Math.round(totalMarks * 10) / 10} / 100</span>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">Written Reviewer Feedback</label>
              <textarea
                rows={4}
                value={comments}
                onChange={(e) => setComments(e.target.value)}
                placeholder="Share strengths, areas to improve, and concrete technical suggestions..."
                className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-950 p-3 text-xs outline-none focus:border-indigo-500"
              />
            </div>

            <Button className="w-full" loading={submitReviewMutation.isPending} onClick={() => submitReviewMutation.mutate()}>
              Save Evaluation Permanently
            </Button>
          </Card>

          <Card className="border border-slate-200 dark:border-white/10 p-6 space-y-3">
            <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
              <Shield className="h-4 w-4 text-indigo-500" /> Status Actions
            </h2>
            <input
              value={statusNotes}
              onChange={(e) => setStatusNotes(e.target.value)}
              placeholder="Optional status notes..."
              className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-950 px-3 py-2 text-xs outline-none focus:border-indigo-500"
            />
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" size="sm" onClick={() => updateStatusMutation.mutate('underReview')}>Under Review</Button>
              <Button variant="secondary" size="sm" onClick={() => updateStatusMutation.mutate('shortlisted')}>Shortlist</Button>
              <Button variant="outline" size="sm" onClick={() => updateStatusMutation.mutate('finalist')}>Finalist</Button>
              <Button variant="danger" size="sm" onClick={() => updateStatusMutation.mutate('rejected')}>Reject</Button>
              {canAwardWinner && (
                <>
                  <Button size="sm" onClick={() => { if (window.confirm('Select this submission as WINNER?')) updateStatusMutation.mutate('winner'); }}>
                    Select Winner
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => updateStatusMutation.mutate('runner_up')}>
                    Runner-up
                  </Button>
                </>
              )}
            </div>
          </Card>
        </div>
      </div>
    </main>
  );
}
