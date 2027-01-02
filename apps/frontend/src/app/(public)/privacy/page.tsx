import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Privacy Policy - Open Innovation Marketplace',
  description: 'How Open Innovation Marketplace collects, stores, and protects student and organizer data.'
};

export default function PrivacyPolicyPage(): JSX.Element {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16 space-y-8 text-slate-700 dark:text-slate-300">
      <header className="space-y-2 border-b border-slate-200 dark:border-white/10 pb-6">
        <h1 className="text-4xl font-bold text-slate-900 dark:text-white">Privacy Policy</h1>
        <p className="text-sm text-slate-500">Last updated: Phase 1 Pilot Edition</p>
      </header>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">1. Information We Collect</h2>
        <p className="text-sm leading-relaxed">
          When you create an account, we collect your name, email address (personal or college email), role, password hash (never stored in plaintext), and optional profile details such as college/university, degree, branch, graduation year, technical skills, GitHub, LinkedIn, and portfolio URLs. When you submit a project, we store the submission details, links, and any uploaded supporting files.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">2. How We Use Information</h2>
        <ul className="list-disc pl-5 space-y-1.5 text-sm">
          <li>Authenticate you securely using HTTP-only session cookies and rotating refresh tokens.</li>
          <li>Allow organizers and assigned reviewers to evaluate submissions for their challenges.</li>
          <li>Display public profile information (excluding your email address) on leaderboards and innovator pages.</li>
          <li>Deliver notifications about submission updates, evaluations, and direct messages.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">3. Data Protection & Submission Privacy</h2>
        <p className="text-sm leading-relaxed">
          Email addresses, passwords, and session tokens are never exposed on public endpoints. Private project submissions (repository links, demo URLs, and reviewer scores) are visible only to the submitting student, the challenge organizer, assigned reviewers for that challenge, and platform administrators.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">4. AI-Assisted Features</h2>
        <p className="text-sm leading-relaxed">
          If optional AI advisory feedback is enabled on a deployment, submitted text is treated strictly as advisory input. Human reviewers always make final scoring and status decisions.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">5. Security Logging & Data Retention</h2>
        <p className="text-sm leading-relaxed">
          To protect user accounts and detect unauthorized access, we record minimal authentication security metadata including login timestamps, account role, browser and operating system name, session status, logout time, and a masked/hashed IP reference. We never store plaintext passwords, raw session tokens, or authentication cookies in security logs, and we do not use browser fingerprinting or covert tracking. Security login logs are accessible strictly to authorized platform administrators and are automatically purged after 90 days (administrative audit logs after 180 days).
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">6. Account Control & Support</h2>
        <p className="text-sm leading-relaxed">
          You may edit your profile at any time from your dashboard. To request account or data deletion during the pilot, please reach out through our{' '}
          <Link href="/contact" className="text-indigo-500 hover:underline">Contact & Support page</Link>.
        </p>
      </section>
    </main>
  );
}
