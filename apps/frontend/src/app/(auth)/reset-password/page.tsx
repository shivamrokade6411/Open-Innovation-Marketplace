'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../services/api';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';

export default function ResetPasswordPage(): JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    setError(null);
    if (!token) {
      setError('Missing password reset token. Please use the link from your email.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await api.post('/api/auth/reset-password', { token, password });
      setDone(true);
      toast.success('Password reset successful! You can now sign in.');
      setTimeout(() => router.push('/login'), 2000);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Invalid or expired reset link.');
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
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Set a new password</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Choose a strong password for your account.</p>

        {done ? (
          <div className="mt-6 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="h-5 w-5 flex-shrink-0" />
            <span>Password updated! Redirecting to sign in...</span>
          </div>
        ) : (
          <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
            <input
              type="password"
              required
              minLength={8}
              className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
              placeholder="New password (min 8 characters)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <input
              type="password"
              required
              minLength={8}
              className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            {error && <p className="text-sm text-red-500">{error}</p>}
            <Button type="submit" className="w-full" loading={loading}>
              Reset password
            </Button>
          </form>
        )}
      </Card>
    </main>
  );
}
