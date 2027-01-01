'use client';

import Link from 'next/link';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Button } from '../../../../components/ui/Button';

export default function CertificatesFeaturePage(): JSX.Element {
  return (
    <main className="min-h-screen bg-slate-50 text-slate-900 dark:bg-[#020d1f] dark:text-white">
      <div className="mx-auto max-w-5xl px-6 pb-16 pt-12 md:px-8 lg:px-10">
        <Link href="/" className="mb-8 inline-flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 transition hover:text-slate-900 dark:hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Back to Home
        </Link>

        <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-3.5 w-3.5" />
          Live & Verifiable
        </div>

        <h1 className="text-4xl font-black leading-tight tracking-tight text-slate-900 dark:text-white md:text-6xl">
          Verified Certificates & Recognition
        </h1>

        <p className="mt-5 max-w-2xl text-lg text-slate-600 dark:text-slate-300">
          Challenge organizers and administrators can issue SHA-256 verifiable certificates with QR codes directly for evaluated submissions.
        </p>

        <div className="mt-10 flex flex-wrap gap-4">
          <Button asChild>
            <Link href="/certificates/verify">Verify a Certificate</Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/certificates">View My Certificates</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
