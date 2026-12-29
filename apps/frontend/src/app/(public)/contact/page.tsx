import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Contact & Support - Open Innovation Marketplace',
  description: 'How to reach the Open Innovation Marketplace pilot support team.'
};

export default function ContactPage(): JSX.Element {
  return (
    <main className="mx-auto max-w-3xl px-6 py-16 space-y-6">
      <h1 className="text-4xl font-bold text-slate-900 dark:text-white">Contact & Support</h1>
      <p className="text-base text-slate-600 dark:text-slate-300">
        Need help with registration, challenge eligibility, submission uploads, or reporting an issue during the Phase 1 pilot?
      </p>
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 p-6 space-y-4 text-sm text-slate-600 dark:text-slate-300">
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white">Bug Reports & Technical Issues</h2>
          <p className="mt-1">
            Open an issue on our{' '}
            <a href="https://github.com/shivamrokade6411/Open-Innovation-Marketplace/issues" target="_blank" rel="noreferrer" className="text-indigo-500 hover:underline">
              GitHub Issues tracker
            </a>{' '}
            with steps to reproduce and any error message shown. Never paste passwords or private tokens.
          </p>
        </div>
        <div>
          <h2 className="font-semibold text-slate-900 dark:text-white">In-App Pilot Coordination</h2>
          <p className="mt-1">
            Logged-in students and organizers can also use{' '}
            <Link href="/messages" className="text-indigo-500 hover:underline">Direct Messages</Link>{' '}
            to coordinate directly with challenge organizers.
          </p>
        </div>
      </div>
    </main>
  );
}
