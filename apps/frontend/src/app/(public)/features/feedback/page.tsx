'use client';

import Link from 'next/link';
import { ArrowLeft, CheckCircle2, MessageSquare, Shield, Star } from 'lucide-react';
import { Button } from '../../../../components/ui/Button';
import { Card } from '../../../../components/ui/Card';

export default function FeedbackFeaturePage(): JSX.Element {
  return (
    <main className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-indigo-500">
        <ArrowLeft className="h-4 w-4" /> Back to Home
      </Link>

      <div className="space-y-4">
        <span className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-indigo-500">
          <MessageSquare className="h-3.5 w-3.5" /> Real Reviewer Feedback
        </span>
        <h1 className="text-4xl font-black tracking-tight text-slate-900 dark:text-white sm:text-5xl">
          Structured Feedback & Rubric Evaluations
        </h1>
        <p className="max-w-2xl text-base text-slate-600 dark:text-slate-400">
          All evaluations and feedback threads on Open Innovation Marketplace are written by authorized organizers and assigned reviewers, permanently persisted in MongoDB, and delivered in real time.
        </p>
      </div>

      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {[
          {
            icon: Star,
            title: '100-Point Rubric',
            text: 'Scored across Problem Understanding (20), Technical Implementation (25), Innovation (20), Usability & Testing (15), and Documentation & Demo (20).'
          },
          {
            icon: Shield,
            title: 'Authorized Reviewers Only',
            text: 'Only challenge organizers, assigned reviewers, and admins can evaluate projects or publish top-level ratings. Private submissions stay protected.'
          },
          {
            icon: CheckCircle2,
            title: 'Real-Time Notifications',
            text: 'Students receive instant database-backed notifications whenever a reviewer posts feedback, submits a score, or updates submission status.'
          }
        ].map((item) => (
          <Card key={item.title} className="border border-slate-200 dark:border-white/10 p-6">
            <item.icon className="h-6 w-6 text-indigo-500" />
            <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">{item.title}</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{item.text}</p>
          </Card>
        ))}
      </div>

      <div className="mt-10 flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/challenges">Browse Active Challenges</Link>
        </Button>
        <Button variant="outline" asChild>
          <Link href="/dashboard">Go to Dashboard</Link>
        </Button>
      </div>
    </main>
  );
}
