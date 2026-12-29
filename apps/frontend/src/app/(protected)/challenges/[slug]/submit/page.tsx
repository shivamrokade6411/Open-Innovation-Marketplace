'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { AlertCircle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../../../../../components/ui/Button';
import { Card } from '../../../../../components/ui/Card';
import { api } from '../../../../../services/api';

const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

type DraftState = {
  title: string;
  problemUnderstanding: string;
  proposedSolution: string;
  description: string;
  techStack: string;
  githubUrl: string;
  videoUrl: string;
  solutionUrl: string;
};

const emptyDraft: DraftState = {
  title: '',
  problemUnderstanding: '',
  proposedSolution: '',
  description: '',
  techStack: '',
  githubUrl: '',
  videoUrl: '',
  solutionUrl: ''
};

export default function SubmissionPage(): JSX.Element {
  const router = useRouter();
  const params = useParams() as { slug: string };
  const storageKey = `oim-submission-draft-${params.slug}`;

  const [step, setStep] = useState(0);
  const [challenge, setChallenge] = useState<any>(null);
  const [draft, setDraft] = useState<DraftState>(emptyDraft);

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [zipFile, setZipFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadChallenge() {
      try {
        const res = await api.get(`/api/challenges/${encodeURIComponent(params.slug)}`);
        if (active && res.data?.success) {
          setChallenge(res.data.data);
        }
      } catch {
        if (active) setError('Failed to load challenge details.');
      }
    }
    void loadChallenge();
    return () => {
      active = false;
    };
  }, [params.slug]);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object') {
          setDraft({ ...emptyDraft, ...parsed });
        }
      }
    } catch {
      window.localStorage.removeItem(storageKey);
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(draft));
    } catch {
      // Ignore quota errors
    }
  }, [draft, storageKey]);

  const validateAndSetFile = (file: File | null, setter: (f: File | null) => void) => {
    if (!file) {
      setter(null);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      toast.error(`"${file.name}" exceeds the 20 MB upload limit.`);
      return;
    }
    setter(file);
  };

  const handleSubmit = async () => {
    if (!challenge?._id) {
      setError('Challenge details are not loaded yet.');
      return;
    }
    if (draft.title.trim().length < 3 || draft.description.trim().length < 20) {
      setError('Title (min 3 chars) and overview description (min 20 chars) are required.');
      setStep(0);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append('challengeId', challenge._id);
      formData.append('title', draft.title.trim());
      formData.append('description', draft.description.trim());
      if (draft.problemUnderstanding.trim()) formData.append('problemUnderstanding', draft.problemUnderstanding.trim());
      if (draft.proposedSolution.trim()) formData.append('proposedSolution', draft.proposedSolution.trim());
      if (draft.techStack.trim()) formData.append('techStack', draft.techStack.trim());
      if (draft.githubUrl.trim()) formData.append('githubUrl', draft.githubUrl.trim());
      if (draft.videoUrl.trim()) formData.append('videoUrl', draft.videoUrl.trim());
      if (draft.solutionUrl.trim()) formData.append('solutionUrl', draft.solutionUrl.trim());

      if (pdfFile) formData.append('pdf', pdfFile);
      if (videoFile) formData.append('video', videoFile);
      if (zipFile) formData.append('code', zipFile);

      const res = await api.post('/api/submissions', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      if (res.data?.success) {
        window.localStorage.removeItem(storageKey);
        toast.success('Solution submitted successfully!');
        const createdId = res.data?.data?._id;
        router.push(createdId ? `/submissions/${createdId}` : '/dashboard');
      } else {
        setError(res.data?.message ?? 'Submission failed.');
      }
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'An error occurred during submission.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="min-h-[80vh] bg-slate-50 dark:bg-[#0a0a0f] px-4 py-12 text-slate-900 dark:text-white md:px-8 lg:px-16">
      <Card variant="glass" className="mx-auto max-w-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#121218]/90 p-6 sm:p-8 shadow-xl">
        <div className="mb-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-500">
            {challenge ? challenge.title : 'Loading challenge...'}
          </p>
          <div className="mt-2 flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
            <span>Step {step + 1} of 4</span>
            <span>Auto-saved locally</span>
          </div>
        </div>

        {error && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-600 dark:text-red-300">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {step === 0 && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold">Project Overview & Approach</h2>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Project Title *</label>
              <input
                className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                placeholder="Name your solution"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Problem Understanding</label>
              <textarea
                className="min-h-24 w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                placeholder="Explain the core problem, constraints, and users affected..."
                value={draft.problemUnderstanding}
                onChange={(e) => setDraft({ ...draft, problemUnderstanding: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Proposed Solution</label>
              <textarea
                className="min-h-24 w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                placeholder="Describe your architecture, key features, and implementation..."
                value={draft.proposedSolution}
                onChange={(e) => setDraft({ ...draft, proposedSolution: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Summary Description *</label>
              <textarea
                className="min-h-28 w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                placeholder="Concise summary of your submission (min 20 characters)..."
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Technologies Used (comma-separated)</label>
              <input
                className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                placeholder="Next.js, Express, MongoDB, TypeScript"
                value={draft.techStack}
                onChange={(e) => setDraft({ ...draft, techStack: e.target.value })}
              />
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-5">
            <h2 className="text-xl font-bold">Links & Repositories</h2>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">GitHub Repository URL</label>
              <input
                type="url"
                className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                placeholder="https://github.com/username/project"
                value={draft.githubUrl}
                onChange={(e) => setDraft({ ...draft, githubUrl: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Live Demo URL (optional)</label>
              <input
                type="url"
                className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                placeholder="https://your-demo.vercel.app"
                value={draft.solutionUrl}
                onChange={(e) => setDraft({ ...draft, solutionUrl: e.target.value })}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase text-slate-500 dark:text-slate-400">Demo Video URL (optional)</label>
              <input
                type="url"
                className="w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-white/5 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                placeholder="https://youtube.com/watch?v=..."
                value={draft.videoUrl}
                onChange={(e) => setDraft({ ...draft, videoUrl: e.target.value })}
              />
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <h2 className="text-xl font-bold">Supporting Files (Optional, max 20 MB each)</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              File contents are validated by type signature. If Cloudinary is not configured on the server, submit links in Step 2 instead.
            </p>
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-5">
              <label className="mb-2 block text-sm font-semibold">Documentation / Pitch Deck (PDF)</label>
              <input
                type="file"
                accept="application/pdf"
                onChange={(e) => validateAndSetFile(e.target.files?.[0] || null, setPdfFile)}
                className="block w-full text-sm text-slate-500"
              />
              {pdfFile && <p className="mt-2 text-xs text-indigo-500">Selected: {pdfFile.name}</p>}
            </div>
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-5">
              <label className="mb-2 block text-sm font-semibold">Walkthrough Video (MP4/WebM/MOV)</label>
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                onChange={(e) => validateAndSetFile(e.target.files?.[0] || null, setVideoFile)}
                className="block w-full text-sm text-slate-500"
              />
              {videoFile && <p className="mt-2 text-xs text-indigo-500">Selected: {videoFile.name}</p>}
            </div>
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-5">
              <label className="mb-2 block text-sm font-semibold">Source Archive (.zip)</label>
              <input
                type="file"
                accept=".zip,application/zip"
                onChange={(e) => validateAndSetFile(e.target.files?.[0] || null, setZipFile)}
                className="block w-full text-sm text-slate-500"
              />
              {zipFile && <p className="mt-2 text-xs text-indigo-500">Selected: {zipFile.name}</p>}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <h2 className="text-xl font-bold">Review & Submit</h2>
            <div className="space-y-2.5 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02] p-5 text-sm">
              <p><strong>Title:</strong> {draft.title || '—'}</p>
              <p><strong>Technologies:</strong> {draft.techStack || '—'}</p>
              <p><strong>GitHub:</strong> {draft.githubUrl || 'Not provided'}</p>
              <p><strong>Live Demo:</strong> {draft.solutionUrl || 'Not provided'}</p>
              <p><strong>Video URL:</strong> {draft.videoUrl || 'Not provided'}</p>
              <p><strong>Files:</strong> {[pdfFile?.name, videoFile?.name, zipFile?.name].filter(Boolean).join(', ') || 'None'}</p>
            </div>
          </div>
        )}

        <div className="mt-8 flex items-center justify-between gap-4 border-t border-slate-200 dark:border-white/10 pt-6">
          <Button type="button" variant="secondary" disabled={submitting} onClick={() => (step === 0 ? router.back() : setStep((c) => c - 1))}>
            Back
          </Button>
          {step === 3 ? (
            <Button type="button" onClick={() => void handleSubmit()} disabled={submitting || !challenge?._id} loading={submitting}>
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Submit Project
            </Button>
          ) : (
            <Button type="button" onClick={() => setStep((c) => c + 1)}>
              Continue
            </Button>
          )}
        </div>
      </Card>
    </main>
  );
}
