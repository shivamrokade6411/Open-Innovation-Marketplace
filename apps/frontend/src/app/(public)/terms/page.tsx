import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Terms & Conditions - Open Innovation Marketplace',
  description: 'Terms of use, intellectual property ownership, and submission visibility rules for Open Innovation Marketplace.'
};

export default function TermsPage(): JSX.Element {
  return (
    <main className="mx-auto max-w-4xl px-6 py-16 space-y-8 text-slate-700 dark:text-slate-300">
      <header className="space-y-2 border-b border-slate-200 dark:border-white/10 pb-6">
        <h1 className="text-4xl font-bold text-slate-900 dark:text-white">Terms & Conditions</h1>
        <p className="text-sm text-slate-500">Includes Intellectual Property & Submission Visibility Rules</p>
      </header>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">1. Open Eligibility & Accounts</h2>
        <p className="text-sm leading-relaxed">
          Open Innovation Marketplace is open to students from any college or university using a valid personal or institutional email address. You are responsible for maintaining the confidentiality of your account credentials and providing accurate profile details.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">2. Intellectual Property (IP) Ownership</h2>
        <p className="text-sm leading-relaxed">
          <strong>Students retain full ownership of their original code, documentation, designs, and ideas</strong> submitted to challenges during the pilot, unless a specific challenge explicitly states otherwise with prior written consent. By submitting a project, you grant the challenge organizer and assigned reviewers a limited, non-exclusive right to access, run, and evaluate your submission strictly for judging purposes.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">3. Submission Visibility Rules</h2>
        <ul className="list-disc pl-5 space-y-1.5 text-sm">
          <li><strong>Private by default:</strong> GitHub links, live demo links, attachments, and detailed scores are visible only to you, the organizer, assigned reviewers, and admins.</li>
          <li><strong>Public winners:</strong> Winning project titles and author names may be displayed on the challenge page and leaderboard after judging concludes.</li>
          <li><strong>No unauthorized copying:</strong> Plagiarizing another student&apos;s work or submitting malicious files is strictly prohibited and may result in disqualification.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">4. Evaluation & Final Decisions</h2>
        <p className="text-sm leading-relaxed">
          Submissions are evaluated by authorized human reviewers using the published rubric (Problem Understanding 20%, Technical Implementation 25%, Innovation 20%, Usability & Testing 15%, Documentation & Demo 20%). Any optional AI feedback is strictly advisory.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">5. Organizer Branding & Payments</h2>
        <p className="text-sm leading-relaxed">
          Organizers may not publish challenges using a college, university, or company name without authorization. Online payment processing is disabled during Phase 1 pilot operations.
        </p>
      </section>

      <p className="text-xs text-slate-500">
        See also our <Link href="/privacy" className="text-indigo-500 hover:underline">Privacy Policy</Link> and{' '}
        <Link href="/contact" className="text-indigo-500 hover:underline">Support Page</Link>.
      </p>
    </main>
  );
}
