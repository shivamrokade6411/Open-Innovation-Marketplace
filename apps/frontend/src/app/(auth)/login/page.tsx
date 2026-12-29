'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { motion } from 'framer-motion';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { loginThunk } from '../../../store/authSlice';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { useAppDispatch } from '../../../lib/useAppDispatch';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
  rememberMe: z.boolean().optional()
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage(): JSX.Element {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting }
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { rememberMe: true }
  });

  const onSubmit = async (values: LoginFormValues): Promise<void> => {
    setError(null);
    const action = await dispatch(
      loginThunk({ email: values.email, password: values.password, rememberMe: values.rememberMe })
    );
    if (loginThunk.fulfilled.match(action)) {
      toast.success(`Welcome back, ${action.payload.user.name}!`);
      const nextPath = searchParams.get('next');
      if (nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')) {
        router.push(nextPath);
        return;
      }
      const role = action.payload.user.role;
      router.push(role === 'admin' ? '/admin' : role === 'company' ? '/company/dashboard' : '/dashboard');
    } else if (loginThunk.rejected.match(action)) {
      setError(action.error.message ?? 'Login failed. Please check your credentials.');
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-16">
      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-[440px]">
        <Card
          variant="glass"
          className="border border-slate-200 dark:border-[#1d2a40] bg-white/90 dark:bg-[#061827]/90 px-6 py-7 shadow-xl backdrop-blur-xl"
        >
          <Link
            href="/"
            className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 transition-colors hover:text-slate-900 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Link>

          <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Welcome back</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            Sign in to continue building, reviewing, and submitting ideas.
          </p>

          <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                Email
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none placeholder:text-slate-400 focus:border-indigo-500"
                placeholder="you@example.com"
                {...register('email')}
              />
              {errors.email && <p className="mt-1 text-xs text-red-500">{errors.email.message}</p>}
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 pr-11 text-slate-900 dark:text-white outline-none placeholder:text-slate-400 focus:border-indigo-500"
                  placeholder="Enter your password"
                  {...register('password')}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  onClick={() => setShowPassword((current) => !current)}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="mt-1 text-xs text-red-500">{errors.password.message}</p>}
            </div>

            <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-slate-300 dark:border-[#1a2c45] text-indigo-600"
                {...register('rememberMe')}
              />
              Keep me signed in
            </label>

            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">
                {error}
              </div>
            )}

            <Button type="submit" className="w-full" loading={isSubmitting}>
              Sign in
            </Button>
          </form>

          <div className="mt-5 flex items-center justify-between text-sm text-slate-600 dark:text-slate-300">
            <Link className="transition hover:text-indigo-500" href="/forgot-password">
              Forgot password?
            </Link>
            <Link className="transition hover:text-indigo-500" href="/register">
              Create account
            </Link>
          </div>
        </Card>
      </motion.div>
    </main>
  );
}
