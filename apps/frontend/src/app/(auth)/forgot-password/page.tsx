'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { api } from '../../../services/api';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';

export default function ForgotPasswordPage(): JSX.Element {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [emailUnavailable, setEmailUnavailable] = useState(false);

  const handleSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setEmailUnavailable(false);

    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/api/auth/forgot-password', { email: email.trim() });
      setMessage(res.data?.message ?? 'If an account with that email exists, a password reset link has been sent.');
      if (res.data?.data?.emailServiceConfigured === false) {
        setEmailUnavailable(true);
      }
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Unable to request a password reset right now.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-16">
      <Card variant="glass" className="w-full max-w-md border border-slate-200 dark:border-[#1d2a40] p-6">
        <Link href="/login" className="mb-4 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-900 dark:hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Back to Sign In
        </Link>
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Forgot password</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Enter your account email and we will send a password reset link.
        </p>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <input
            type="email"
            required
            className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          {error && <p className="text-sm text-red-500">{error}</p>}
          {message && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{message}</span>
            </div>
          )}
          {emailUnavailable && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              Note: Outbound SMTP email is not configured on this server environment.
            </p>
          )}
          <Button type="submit" className="w-full" loading={loading}>
            Send reset link
          </Button>
        </form>
      </Card>
    </main>
  );
}
