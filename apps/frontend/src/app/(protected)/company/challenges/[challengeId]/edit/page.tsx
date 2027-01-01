'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../../../../services/api';
import { Button } from '../../../../../../components/ui/Button';
import { Card } from '../../../../../../components/ui/Card';

const CATEGORIES = [
  { value: 'fullstack', label: 'Full-Stack Development' },
  { value: 'ai-ml', label: 'AI and Machine Learning' },
  { value: 'cybersecurity', label: 'Cybersecurity' },
  { value: 'data-science', label: 'Data Science' },
  { value: 'cloud-devops', label: 'Cloud and DevOps' },
  { value: 'mobile', label: 'Mobile Development' },
  { value: 'iot-embedded', label: 'IoT and Embedded Systems' },
  { value: 'other', label: 'Other' }
];

function toDateInputValue(raw: unknown): string {
  if (!raw) return '';
  const d = new Date(String(raw));
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export default function EditChallengePage(): JSX.Element {
  const { challengeId } = useParams() as { challengeId: string };
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '',
    category: 'fullstack',
    difficulty: 'medium',
    status: 'draft',
    participationType: 'both',
    maxTeamSize: 5,
    maxParticipants: 0,
    industry: 'Other',
    description: '',
    problemStatement: '',
    expectedSolution: '',
    eligibility: 'Open to students from any college or university.',
    startDate: '',
    deadline: '',
    techStack: '',
    isRemote: true,
    prizeFirst: 0,
    prizeSecond: 0,
    prizeThird: 0
  });

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError(null);
      try {
        const res = await api.get(`/api/challenges/${encodeURIComponent(challengeId)}`);
        const c = res.data?.data;
        if (!active || !c) return;
        setForm({
          title: c.title ?? '',
          category: c.category ?? 'fullstack',
          difficulty: c.difficulty ?? 'medium',
          status: c.status ?? 'draft',
          participationType: c.participationType ?? 'both',
          maxTeamSize: Number(c.maxTeamSize ?? 5),
          maxParticipants: Number(c.maxParticipants ?? 0),
          industry: c.industry ?? 'Other',
          description: c.description ?? '',
          problemStatement: c.problemStatement ?? '',
          expectedSolution: c.expectedSolution ?? '',
          eligibility: c.eligibility ?? 'Open to students from any college or university.',
          startDate: toDateInputValue(c.startDate),
          deadline: toDateInputValue(c.deadline),
          techStack: Array.isArray(c.techStack) ? c.techStack.join(', ') : '',
          isRemote: c.isRemote !== false,
          prizeFirst: Number(c.prizes?.first ?? 0),
          prizeSecond: Number(c.prizes?.second ?? 0),
          prizeThird: Number(c.prizes?.third ?? 0)
        });
      } catch (err: any) {
        if (active) setError(err?.response?.data?.message ?? 'Failed to load challenge.');
      } finally {
        if (active) setLoading(false);
      }
    }
    if (challengeId) void load();
    return () => {
      active = false;
    };
  }, [challengeId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.description.trim() || !form.problemStatement.trim()) {
      toast.error('Title, description, and problem statement are required.');
      return;
    }
    if (!form.startDate || !form.deadline) {
      toast.error('Start date and deadline are required.');
      return;
    }
    if (new Date(form.deadline) <= new Date(form.startDate)) {
      toast.error('Deadline must be after the start date.');
      return;
    }

    setSaving(true);
    try {
      const first = Number(form.prizeFirst) || 0;
      const second = Number(form.prizeSecond) || 0;
      const third = Number(form.prizeThird) || 0;
      await api.put(`/api/challenges/${encodeURIComponent(challengeId)}`, {
        title: form.title.trim(),
        category: form.category,
        difficulty: form.difficulty,
        status: form.status,
        participationType: form.participationType,
        maxTeamSize: Number(form.maxTeamSize) || 5,
        maxParticipants: Number(form.maxParticipants) || 0,
        industry: form.industry.trim() || 'Other',
        description: form.description.trim(),
        problemStatement: form.problemStatement.trim(),
        expectedSolution: form.expectedSolution.trim(),
        expectedOutcome: form.expectedSolution.trim(),
        eligibility: form.eligibility.trim() || 'Open to students from any college or university.',
        startDate: new Date(form.startDate).toISOString(),
        deadline: new Date(form.deadline).toISOString(),
        techStack: form.techStack.split(',').map((s) => s.trim()).filter(Boolean),
        isRemote: form.isRemote,
        prizes: { first, second, third, total: first + second + third }
      });
      toast.success('Challenge updated successfully!');
      router.push('/company/dashboard');
    } catch (err: any) {
      toast.error(err?.response?.data?.message ?? 'Failed to update challenge.');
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

  if (error) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Cannot Edit Challenge</h1>
        <p className="mt-2 text-sm text-red-500">{error}</p>
        <div className="mt-6">
          <Button asChild><Link href="/company/dashboard">Back to Organizer Dashboard</Link></Button>
        </div>
      </div>
    );
  }

  const inputClass =
    'w-full rounded-xl border border-slate-300 dark:border-white/10 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-white outline-none focus:border-indigo-500';

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <Link href="/company/dashboard" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-indigo-500">
        <ArrowLeft className="h-4 w-4" /> Back to Organizer Dashboard
      </Link>

      <div>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Edit Challenge</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Update challenge requirements, timeline, eligibility, or publication status.
        </p>
      </div>

      <Card className="border border-slate-200 dark:border-white/10 p-6 sm:p-8">
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Title</label>
            <input className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Category</label>
              <select className={inputClass} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Difficulty</label>
              <select className={inputClass} value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
                <option value="expert">Expert</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Status</label>
              <select className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="draft">Draft</option>
                <option value="active">Active (Published)</option>
                <option value="review">In Review (Closed)</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Start Date</label>
              <input type="date" className={inputClass} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} required />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Deadline</label>
              <input type="date" className={inputClass} value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} required />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Participation</label>
              <select className={inputClass} value={form.participationType} onChange={(e) => setForm({ ...form, participationType: e.target.value })}>
                <option value="individual">Individual</option>
                <option value="team">Team</option>
                <option value="both">Both</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Max Team Size</label>
              <input type="number" min={1} max={20} className={inputClass} value={form.maxTeamSize} onChange={(e) => setForm({ ...form, maxTeamSize: Number(e.target.value) })} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Max Participants (0 = unlimited)</label>
              <input type="number" min={0} className={inputClass} value={form.maxParticipants} onChange={(e) => setForm({ ...form, maxParticipants: Number(e.target.value) })} />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Description</label>
            <textarea rows={4} className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Problem Statement</label>
            <textarea rows={4} className={inputClass} value={form.problemStatement} onChange={(e) => setForm({ ...form, problemStatement: e.target.value })} required />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Expected Solution</label>
            <textarea rows={3} className={inputClass} value={form.expectedSolution} onChange={(e) => setForm({ ...form, expectedSolution: e.target.value })} />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Eligibility</label>
            <textarea rows={2} className={inputClass} value={form.eligibility} onChange={(e) => setForm({ ...form, eligibility: e.target.value })} />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Technologies (comma-separated)</label>
              <input className={inputClass} value={form.techStack} onChange={(e) => setForm({ ...form, techStack: e.target.value })} placeholder="React, Node.js, MongoDB" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">Industry</label>
              <input className={inputClass} value={form.industry} onChange={(e) => setForm({ ...form, industry: e.target.value })} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">1st Prize</label>
              <input type="number" min={0} className={inputClass} value={form.prizeFirst} onChange={(e) => setForm({ ...form, prizeFirst: Number(e.target.value) })} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">2nd Prize</label>
              <input type="number" min={0} className={inputClass} value={form.prizeSecond} onChange={(e) => setForm({ ...form, prizeSecond: Number(e.target.value) })} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-500">3rd Prize</label>
              <input type="number" min={0} className={inputClass} value={form.prizeThird} onChange={(e) => setForm({ ...form, prizeThird: Number(e.target.value) })} />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-200 dark:border-white/10">
            <Button type="button" variant="secondary" asChild>
              <Link href="/company/dashboard">Cancel</Link>
            </Button>
            <Button type="submit" loading={saving}>
              <Save className="h-4 w-4" /> Save Changes
            </Button>
          </div>
        </form>
      </Card>
    </main>
  );
}
