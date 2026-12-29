'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  Eye,
  Globe,
  Loader2,
  MapPin,
  Trophy,
  Users,
  CheckCircle2,
  Building2,
  Clock
} from 'lucide-react';
import { api } from '../../../../services/api';
import { Button } from '../../../../components/ui/Button';
import { Badge } from '../../../../components/ui/Badge';
import { Card } from '../../../../components/ui/Card';
import { SaveChallengeButton } from '../../../../components/challenges/SaveChallengeButton';

export default function ChallengeDetailsPage(): JSX.Element {
  const params = useParams();
  const slug = String(params?.slug ?? '');
  const [challenge, setChallenge] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadChallenge() {
      if (!slug) return;
      setLoading(true);
      setError(null);
      try {
        const res = await api.get(`/api/challenges/${encodeURIComponent(slug)}`);
        if (active) setChallenge(res.data?.data ?? null);
      } catch (err: any) {
        if (active) setError(err?.response?.data?.message ?? 'Challenge not found.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadChallenge();
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading challenge details...</p>
      </div>
    );
  }

  if (error || !challenge) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Challenge Not Found</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-400">{error ?? 'This challenge may have been removed or is not yet published.'}</p>
        <div className="mt-8">
          <Button asChild>
            <Link href="/challenges">Browse All Challenges</Link>
          </Button>
        </div>
      </div>
    );
  }

  const company = typeof challenge.companyId === 'object' ? challenge.companyId : null;
  const deadline = challenge.deadline ? new Date(challenge.deadline) : null;
  const isExpired = deadline ? deadline.getTime() < Date.now() : false;
  const canSubmit = challenge.status === 'active' && !isExpired;
  const totalPrize = challenge.prizes?.total ?? (
    Number(challenge.prizes?.first ?? 0) + Number(challenge.prizes?.second ?? 0) + Number(challenge.prizes?.third ?? 0)
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/challenges"
        className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-indigo-500"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Challenges
      </Link>

      <div className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card className="border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6 sm:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={challenge.status === 'active' ? 'success' : 'warning'}>
                {challenge.status}
              </Badge>
              <Badge>{challenge.category}</Badge>
              <Badge variant="secondary">{challenge.difficulty}</Badge>
              {challenge.isRemote && (
                <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/10 px-2.5 py-0.5 text-xs font-medium text-cyan-600 dark:text-cyan-300">
                  <Globe className="h-3 w-3" /> Remote
                </span>
              )}
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
              {challenge.title}
            </h1>

            {company && (
              <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
                <Link
                  href={company.slug ? `/companies/${company.slug}` : '/companies'}
                  className="inline-flex items-center gap-2 font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <Building2 className="h-4 w-4" />
                  {company.companyName}
                </Link>
                {company.location && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {company.location}
                  </span>
                )}
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5" /> {challenge.views ?? 0} views
                </span>
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" /> {challenge.submissionsCount ?? 0} submissions
                </span>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {canSubmit ? (
                <Button asChild size="lg">
                  <Link href={`/challenges/${challenge._id}/submit`}>Submit Solution</Link>
                </Button>
              ) : (
                <Button disabled size="lg">
                  {isExpired ? 'Deadline Passed' : `Status: ${challenge.status}`}
                </Button>
              )}
              <SaveChallengeButton slug={challenge.slug ?? challenge._id} challengeId={challenge._id} />
              <Button variant="outline" asChild>
                <Link href={`/tracker/${challenge._id}`}>Live Tracker</Link>
              </Button>
            </div>
          </Card>

          <Card className="space-y-4 border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6 sm:p-8">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Overview</h2>
            <p className="whitespace-pre-line leading-relaxed text-slate-700 dark:text-slate-300">
              {challenge.description}
            </p>
          </Card>

          <Card className="space-y-4 border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6 sm:p-8">
            <h2 className="text-xl font-bold text-slate-900 dark:text-white">Problem Statement</h2>
            <p className="whitespace-pre-line leading-relaxed text-slate-700 dark:text-slate-300">
              {challenge.problemStatement}
            </p>
          </Card>

          {challenge.expectedSolution && (
            <Card className="space-y-4 border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6 sm:p-8">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Expected Solution</h2>
              <p className="whitespace-pre-line leading-relaxed text-slate-700 dark:text-slate-300">
                {challenge.expectedSolution}
              </p>
            </Card>
          )}

          {Array.isArray(challenge.requirements) && challenge.requirements.length > 0 && (
            <Card className="space-y-4 border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6 sm:p-8">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">Requirements & Eligibility</h2>
              <ul className="space-y-2.5">
                {challenge.requirements.map((req: string, idx: number) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-emerald-500" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <aside className="space-y-6">
          <Card className="border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-500">
              <Trophy className="h-5 w-5" /> Prize Pool
            </div>
            <div className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
              ${totalPrize.toLocaleString()}
            </div>
            <div className="mt-4 space-y-2 border-t border-slate-200 dark:border-white/10 pt-4 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">1st Place</span>
                <span className="font-semibold text-slate-900 dark:text-white">${Number(challenge.prizes?.first ?? 0).toLocaleString()}</span>
              </div>
              {Number(challenge.prizes?.second ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">2nd Place</span>
                  <span className="font-semibold text-slate-900 dark:text-white">${Number(challenge.prizes.second).toLocaleString()}</span>
                </div>
              )}
              {Number(challenge.prizes?.third ?? 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">3rd Place</span>
                  <span className="font-semibold text-slate-900 dark:text-white">${Number(challenge.prizes.third).toLocaleString()}</span>
                </div>
              )}
            </div>
          </Card>

          <Card className="space-y-3 border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6 text-sm">
            <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
              <Calendar className="h-4 w-4 text-indigo-500" /> Timeline
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Start Date</span>
              <span className="font-medium text-slate-900 dark:text-white">
                {challenge.startDate ? new Date(challenge.startDate).toLocaleDateString() : 'TBD'}
              </span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span>Deadline</span>
              <span className={`font-medium ${isExpired ? 'text-red-500' : 'text-slate-900 dark:text-white'}`}>
                {deadline ? deadline.toLocaleDateString() : 'TBD'}
              </span>
            </div>
            <div className="flex justify-between text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> Team Size</span>
              <span className="font-medium text-slate-900 dark:text-white">Up to {challenge.maxTeamSize ?? 5}</span>
            </div>
          </Card>

          {Array.isArray(challenge.techStack) && challenge.techStack.length > 0 && (
            <Card className="border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recommended Skills & Tech</h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {challenge.techStack.map((skill: string) => (
                  <span
                    key={skill}
                    className="rounded-lg border border-indigo-500/20 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-300"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
