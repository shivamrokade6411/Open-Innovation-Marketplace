'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Award, CheckCircle2, Clock, ExternalLink, Loader2, Pencil, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { api } from '../../../../services/api';
import { useSocket } from '../../../../hooks/useSocket';
import { selectCurrentUser, selectIsAuthenticated } from '../../../../store/authSlice';
import { Badge } from '../../../../components/ui/Badge';
import { Button } from '../../../../components/ui/Button';
import { Card } from '../../../../components/ui/Card';

export default function SubmissionDetailPage(): JSX.Element {
  const params = useParams() as { submissionId: string };
  const currentUser = useSelector(selectCurrentUser);
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const feedbackSocket = useSocket('/feedback', Boolean(isAuthenticated && params.submissionId));
  const notifSocket = useSocket('/notifications', isAuthenticated);
  const myId = currentUser?.id ?? currentUser?._id ?? '';

  const [submission, setSubmission] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [auditTrail, setAuditTrail] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editForm, setEditForm] = useState({
    title: '',
    description: '',
    problemUnderstanding: '',
    proposedSolution: '',
    githubUrl: '',
    solutionUrl: '',
    videoUrl: '',
    techStack: ''
  });

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [subRes, revRes, auditRes] = await Promise.all([
        api.get(`/api/submissions/${params.submissionId}`),
        api.get(`/api/submissions/${params.submissionId}/reviews`),
        api.get(`/api/submissions/${params.submissionId}/audit-trail`)
      ]);
      const sub = subRes.data?.data;
      setSubmission(sub);
      setReviews(revRes.data?.data ?? []);
      setAuditTrail(auditRes.data?.data ?? []);
      if (sub) {
        setEditForm({
          title: sub.title ?? '',
          description: sub.description ?? '',
          problemUnderstanding: sub.problemUnderstanding ?? '',
          proposedSolution: sub.proposedSolution ?? '',
          githubUrl: sub.githubUrl ?? '',
          solutionUrl: sub.solutionUrl ?? '',
          videoUrl: sub.videoUrl ?? '',
          techStack: Array.isArray(sub.techStack) ? sub.techStack.join(', ') : ''
        });
      }
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'You do not have access to this submission.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (params.submissionId) void loadData();
  }, [params.submissionId]);

  useEffect(() => {
    if (!feedbackSocket || !params.submissionId) return;
    feedbackSocket.emit('subscribe-submission', params.submissionId);
    const onFeedback = (payload: { submissionId?: string }) => {
      if (!payload?.submissionId || payload.submissionId === params.submissionId) {
        void loadData();
      }
    };
    feedbackSocket.on('feedback-added', onFeedback);
    feedbackSocket.on('feedback-updated', onFeedback);
    return () => {
      feedbackSocket.emit('unsubscribe-submission', params.submissionId);
      feedbackSocket.off('feedback-added', onFeedback);
      feedbackSocket.off('feedback-updated', onFeedback);
    };
  }, [feedbackSocket, params.submissionId]);

  useEffect(() => {
    if (!notifSocket) return;
    const onNotif = (notif: { data?: { submissionId?: string } }) => {
      if (notif?.data?.submissionId === params.submissionId) {
        void loadData();
      }
    };
    notifSocket.on('new_notification', onNotif);
    return () => {
      notifSocket.off('new_notification', onNotif);
    };
  }, [notifSocket, params.submissionId]);

  const handleSaveEdit = async () => {
    setSaving(true);
    try {
      const res = await api.put(`/api/submissions/${params.submissionId}`, {
        title: editForm.title.trim(),
        description: editForm.description.trim(),
        problemUnderstanding: editForm.problemUnderstanding.trim(),
        proposedSolution: editForm.proposedSolution.trim(),
        githubUrl: editForm.githubUrl.trim(),
        solutionUrl: editForm.solutionUrl.trim(),
        videoUrl: editForm.videoUrl.trim(),
        techStack: editForm.techStack
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      });
      setSubmission({ ...submission, ...res.data?.data });
      setEditing(false);
      toast.success('Submission updated!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed to update submission.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (error || !submission) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Submission Unavailable</h1>
        <p className="mt-2 text-sm text-slate-500">{error ?? 'Submission not found.'}</p>
        <div className="mt-6">
          <Button asChild><Link href="/dashboard">Back to Dashboard</Link></Button>
        </div>
      </div>
    );
  }

  const ownerId = String(submission.userId?._id ?? submission.userId ?? '');
  const challenge = typeof submission.challengeId === 'object' ? submission.challengeId : null;
  const deadlinePassed = challenge?.deadline ? new Date(challenge.deadline).getTime() < Date.now() : false;
  const isLocked = submission.status === 'winner' || submission.status === 'rejected';
  const canEdit = ownerId === myId && !deadlinePassed && !isLocked;

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-indigo-500">
        <ArrowLeft className="h-4 w-4" /> Back to Dashboard
      </Link>

      <Card className="border border-slate-200 dark:border-white/10 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={submission.status === 'winner' ? 'success' : submission.status === 'rejected' ? 'danger' : 'primary'}>
                {submission.status}
              </Badge>
              {submission.score > 0 && (
                <span className="rounded-full bg-indigo-500/15 px-3 py-0.5 text-xs font-bold text-indigo-500">
                  Final Reviewer Score: {submission.score}/100
                </span>
              )}
            </div>
            <h1 className="mt-3 text-3xl font-bold text-slate-900 dark:text-white">{submission.title}</h1>
            {challenge && (
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Challenge:{' '}
                <Link href={`/challenges/${challenge.slug ?? challenge._id}`} className="text-indigo-500 hover:underline">
                  {challenge.title}
                </Link>
              </p>
            )}
          </div>
          {canEdit && !editing && (
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="h-4 w-4" /> Edit Submission
            </Button>
          )}
        </div>

        {editing ? (
          <div className="mt-6 space-y-4">
            <input className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm" value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} placeholder="Title" />
            <textarea rows={3} className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm" value={editForm.problemUnderstanding} onChange={(e) => setEditForm({ ...editForm, problemUnderstanding: e.target.value })} placeholder="Problem understanding" />
            <textarea rows={3} className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm" value={editForm.proposedSolution} onChange={(e) => setEditForm({ ...editForm, proposedSolution: e.target.value })} placeholder="Proposed solution" />
            <textarea rows={4} className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm" value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} placeholder="Description" />
            <input className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900 px-4 py-2.5 text-sm" value={editForm.techStack} onChange={(e) => setEditForm({ ...editForm, techStack: e.target.value })} placeholder="Tech stack (comma-separated)" />
            <div className="grid gap-3 sm:grid-cols-3">
              <input className="rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900 px-3 py-2 text-sm" value={editForm.githubUrl} onChange={(e) => setEditForm({ ...editForm, githubUrl: e.target.value })} placeholder="GitHub URL" />
              <input className="rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900 px-3 py-2 text-sm" value={editForm.solutionUrl} onChange={(e) => setEditForm({ ...editForm, solutionUrl: e.target.value })} placeholder="Live Demo URL" />
              <input className="rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-900 px-3 py-2 text-sm" value={editForm.videoUrl} onChange={(e) => setEditForm({ ...editForm, videoUrl: e.target.value })} placeholder="Video URL" />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setEditing(false)}>Cancel</Button>
              <Button size="sm" loading={saving} onClick={() => void handleSaveEdit()}><Save className="h-4 w-4" /> Save Changes</Button>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-5 text-sm">
            {submission.problemUnderstanding && (
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">Problem Understanding</h2>
                <p className="mt-1 whitespace-pre-line text-slate-600 dark:text-slate-300">{submission.problemUnderstanding}</p>
              </div>
            )}
            {submission.proposedSolution && (
              <div>
                <h2 className="font-semibold text-slate-900 dark:text-white">Proposed Solution</h2>
                <p className="mt-1 whitespace-pre-line text-slate-600 dark:text-slate-300">{submission.proposedSolution}</p>
              </div>
            )}
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">Summary</h2>
              <p className="mt-1 whitespace-pre-line text-slate-600 dark:text-slate-300">{submission.description}</p>
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              {submission.githubUrl && (
                <a href={submission.githubUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs font-semibold hover:border-indigo-500">
                  GitHub Repository <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {submission.solutionUrl && (
                <a href={submission.solutionUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs font-semibold hover:border-indigo-500">
                  Live Demo <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              {submission.videoUrl && (
                <a href={submission.videoUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-white/15 px-3 py-2 text-xs font-semibold hover:border-indigo-500">
                  Demo Video <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </div>
        )}
      </Card>

      <Card className="border border-slate-200 dark:border-white/10 p-6">
        <h2 className="flex items-center gap-2 text-xl font-bold text-slate-900 dark:text-white">
          <Award className="h-5 w-5 text-indigo-500" /> Reviewer Evaluations & Feedback
        </h2>
        {reviews.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
            No human reviewer evaluation has been submitted yet. Scores and written feedback will appear here once reviewed.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            {reviews.map((rev) => (
              <div key={rev._id} className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900 dark:text-white">{rev.judgeId?.name ?? 'Authorized Reviewer'}</span>
                  <span className="text-lg font-black text-indigo-500">{rev.weightedScore}/100</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-5">
                  <div className="rounded-lg bg-white dark:bg-slate-900 p-2"><span className="text-slate-400">Problem (20%)</span><div className="font-bold">{rev.scoreProblemUnderstanding ?? rev.scoreImpact ?? '—'}</div></div>
                  <div className="rounded-lg bg-white dark:bg-slate-900 p-2"><span className="text-slate-400">Technical (25%)</span><div className="font-bold">{rev.scoreTechnical}</div></div>
                  <div className="rounded-lg bg-white dark:bg-slate-900 p-2"><span className="text-slate-400">Innovation (20%)</span><div className="font-bold">{rev.scoreInnovation}</div></div>
                  <div className="rounded-lg bg-white dark:bg-slate-900 p-2"><span className="text-slate-400">Usability (15%)</span><div className="font-bold">{rev.scoreUsabilityTesting ?? rev.scoreFeasibility ?? '—'}</div></div>
                  <div className="rounded-lg bg-white dark:bg-slate-900 p-2"><span className="text-slate-400">Docs/Demo (20%)</span><div className="font-bold">{rev.scoreDocumentationDemo ?? rev.scorePresentation ?? '—'}</div></div>
                </div>
                {rev.comments && <p className="text-sm text-slate-700 dark:text-slate-300">{rev.comments}</p>}
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="border border-slate-200 dark:border-white/10 p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
          <Clock className="h-5 w-5 text-indigo-500" /> Status & Evaluation History
        </h2>
        {auditTrail.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No status changes logged yet.</p>
        ) : (
          <div className="mt-4 space-y-2.5 text-sm">
            {auditTrail.map((entry) => (
              <div key={entry._id} className="flex items-start gap-2.5 border-b border-slate-100 dark:border-white/5 pb-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                <div>
                  <span className="font-semibold uppercase text-xs text-indigo-500">{entry.action}</span>
                  {entry.notes && <p className="text-slate-600 dark:text-slate-300">{entry.notes}</p>}
                  <span className="text-xs text-slate-400">{new Date(entry.createdAt).toLocaleString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </main>
  );
}
