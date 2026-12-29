import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '../../../components/ui/Button';

export const metadata: Metadata = {
  title: 'About - Open Innovation Marketplace',
  description: 'Connecting students from any college across India with real technical challenges and reviewer feedback.'
};

export default function AboutPage(): JSX.Element {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16 space-y-8">
      <h1 className="text-4xl font-bold text-slate-900 dark:text-white">About Open Innovation Marketplace</h1>
      <p className="text-base leading-relaxed text-slate-600 dark:text-slate-300">
        Open Innovation Marketplace (OIM) is a full-stack technical challenge platform built to help students from any college or university build real-world engineering portfolios. Students discover structured problem statements, submit working projects, and receive transparent, rubric-based feedback from authorized human reviewers.
      </p>
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { title: 'Open to All Colleges', desc: 'Register with a personal Gmail or college email — no institution restrictions.' },
          { title: 'Human-Reviewed Rubric', desc: 'Evaluated on Problem Understanding (20%), Technical (25%), Innovation (20%), Usability/Testing (15%), and Docs/Demo (20%).' },
          { title: 'Student IP Protection', desc: 'Your submissions stay private to authorized reviewers while you retain ownership of your original code.' }
        ].map((item) => (
          <div key={item.title} className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-5">
            <h2 className="font-semibold text-slate-900 dark:text-white">{item.title}</h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{item.desc}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-3">
        <Button asChild><Link href="/challenges">Explore Challenges</Link></Button>
        <Button variant="outline" asChild><Link href="/register">Create Student Account</Link></Button>
      </div>
    </main>
  );
}
