'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { z } from 'zod';
import { AlertCircle, Building2, Rocket } from 'lucide-react';
import toast from 'react-hot-toast';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';
import { registerThunk } from '../../../store/authSlice';
import { useAppDispatch } from '../../../lib/useAppDispatch';

type PublicRole = 'innovator' | 'company';

type FormState = {
  role: PublicRole;
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
  college: string;
  degree: string;
  branch: string;
  graduationYear: string;
  companyName: string;
  industry: string;
  skills: string;
  bio: string;
};

const defaultState: FormState = {
  role: 'innovator',
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
  college: '',
  degree: '',
  branch: '',
  graduationYear: '',
  companyName: '',
  industry: '',
  skills: '',
  bio: ''
};

export default function RegisterPage(): JSX.Element {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<FormState>(defaultState);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const progress = useMemo(() => ((step + 1) / 3) * 100, [step]);

  const handleNext = async (): Promise<void> => {
    setError(null);
    try {
      if (step === 0) {
        z.enum(['innovator', 'company']).parse(values.role);
        setStep(1);
        return;
      }

      if (step === 1) {
        z.object({
          name: z.string().trim().min(2, 'Name must be at least 2 characters'),
          email: z.string().trim().email('Please enter a valid email'),
          password: z.string().min(8, 'Password must be at least 8 characters'),
          confirmPassword: z.string()
        })
          .refine((d) => d.password === d.confirmPassword, {
            message: 'Passwords do not match',
            path: ['confirmPassword']
          })
          .parse(values);
        setStep(2);
        return;
      }

      if (values.role === 'company' && values.companyName.trim().length < 2) {
        setError('Please enter your company or organization name.');
        return;
      }

      if (values.role === 'innovator' && values.graduationYear.trim()) {
        const yr = Number(values.graduationYear);
        if (!Number.isInteger(yr) || yr < 1990 || yr > 2035) {
          setError('Please enter a valid graduation year (1990–2035).');
          return;
        }
      }

      setSubmitting(true);
      const payload: Record<string, unknown> = {
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        role: values.role,
        bio: values.bio.trim() || undefined
      };
      if (values.role === 'company') {
        payload.companyName = values.companyName.trim();
        payload.industry = values.industry.trim() || undefined;
      } else {
        payload.college = values.college.trim() || undefined;
        payload.degree = values.degree.trim() || undefined;
        payload.branch = values.branch.trim() || undefined;
        payload.graduationYear = values.graduationYear.trim() ? Number(values.graduationYear) : undefined;
        payload.skills = values.skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
      }

      const action = await dispatch(registerThunk(payload));
      if (registerThunk.fulfilled.match(action)) {
        toast.success(
          action.payload.emailVerificationRequired
            ? 'Account created! Please verify your email.'
            : 'Account created successfully!'
        );
        const role = action.payload.user.role;
        router.push(role === 'company' ? '/company/dashboard' : '/dashboard');
      } else if (registerThunk.rejected.match(action)) {
        setError(action.error.message ?? 'Registration failed');
      }
    } catch (submitError) {
      if (submitError instanceof z.ZodError) {
        setError(submitError.errors.map((e) => e.message).join(' '));
      } else {
        setError(submitError instanceof Error ? submitError.message : 'Registration failed');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-16">
      <Card
        variant="glass"
        className="w-full max-w-[580px] border border-slate-200 dark:border-[#1d2a40] bg-white/90 dark:bg-[#061827]/90 px-6 py-7 shadow-xl backdrop-blur-xl"
      >
        <div className="mb-6">
          <div className="mb-2 flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
            <span>Step {step + 1} of 3</span>
            <span>{Math.round(progress)}%</span>
          </div>
          <div className="h-2 rounded-full bg-slate-200 dark:bg-[#1a2c45]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500 transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <motion.div key={step} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} className="space-y-5">
          {step === 0 && (
            <div>
              <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">Create your account</h1>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                Open to students from any college or university across India (personal emails like Gmail supported) and verified organizers.
              </p>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(
                  [
                    {
                      role: 'innovator' as const,
                      title: 'Student / Innovator',
                      desc: 'Browse real technical challenges, submit projects, and receive reviewer feedback.',
                      icon: Rocket
                    },
                    {
                      role: 'company' as const,
                      title: 'Organizer / Company',
                      desc: 'Publish technical challenges, assign reviewers, and evaluate submissions.',
                      icon: Building2
                    }
                  ] as const
                ).map(({ role, title, desc, icon: Icon }) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => setValues((cur) => ({ ...cur, role }))}
                    className={`rounded-2xl border p-5 text-left transition ${
                      values.role === role
                        ? 'border-indigo-500 bg-indigo-500/10'
                        : 'border-slate-200 dark:border-[#1a2c45] bg-slate-50 dark:bg-[#0b1d2d] hover:border-indigo-400/50'
                    }`}
                  >
                    <Icon className={`h-6 w-6 ${values.role === role ? 'text-indigo-500' : 'text-slate-400'}`} />
                    <div className="mt-3 text-lg font-semibold text-slate-900 dark:text-white">{title}</div>
                    <div className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Account credentials</h2>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Full name</label>
                <input
                  className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                  placeholder="Aarav Sharma"
                  value={values.name}
                  onChange={(e) => setValues((cur) => ({ ...cur, name: e.target.value }))}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                  Email (personal Gmail or college email)
                </label>
                <input
                  type="email"
                  className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                  placeholder="you@gmail.com"
                  value={values.email}
                  onChange={(e) => setValues((cur) => ({ ...cur, email: e.target.value }))}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Password</label>
                  <input
                    type="password"
                    className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                    placeholder="Min 8 characters"
                    value={values.password}
                    onChange={(e) => setValues((cur) => ({ ...cur, password: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Confirm password</label>
                  <input
                    type="password"
                    className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                    placeholder="Repeat password"
                    value={values.confirmPassword}
                    onChange={(e) => setValues((cur) => ({ ...cur, confirmPassword: e.target.value }))}
                  />
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                {values.role === 'company' ? 'Organization details' : 'Your student profile'}
              </h2>
              {values.role === 'company' ? (
                <>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                      Organization / Company name *
                    </label>
                    <input
                      className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                      placeholder="Organization name"
                      value={values.companyName}
                      onChange={(e) => setValues((cur) => ({ ...cur, companyName: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Industry / Domain</label>
                    <input
                      className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                      placeholder="Full-Stack, AI/ML, Cybersecurity, Education..."
                      value={values.industry}
                      onChange={(e) => setValues((cur) => ({ ...cur, industry: e.target.value }))}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                      College / University
                    </label>
                    <input
                      className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                      placeholder="Any college or university"
                      value={values.college}
                      onChange={(e) => setValues((cur) => ({ ...cur, college: e.target.value }))}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Degree</label>
                      <input
                        className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                        placeholder="B.Tech, BCA, M.Tech..."
                        value={values.degree}
                        onChange={(e) => setValues((cur) => ({ ...cur, degree: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Branch</label>
                      <input
                        className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                        placeholder="CSE, IT, ECE..."
                        value={values.branch}
                        onChange={(e) => setValues((cur) => ({ ...cur, branch: e.target.value }))}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Grad. Year</label>
                      <input
                        type="number"
                        min={1990}
                        max={2035}
                        className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                        placeholder="2027"
                        value={values.graduationYear}
                        onChange={(e) => setValues((cur) => ({ ...cur, graduationYear: e.target.value }))}
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">
                      Technical Skills (comma-separated)
                    </label>
                    <input
                      className="w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                      placeholder="TypeScript, React, Node.js, Python, ML"
                      value={values.skills}
                      onChange={(e) => setValues((cur) => ({ ...cur, skills: e.target.value }))}
                    />
                  </div>
                </>
              )}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700 dark:text-slate-200">Bio / Overview</label>
                <textarea
                  className="min-h-24 w-full rounded-xl border border-slate-300 dark:border-[#1a2c45] bg-white dark:bg-[#0b1d2d] px-4 py-3 text-slate-900 dark:text-white outline-none focus:border-indigo-500"
                  placeholder={
                    values.role === 'company'
                      ? 'Briefly describe your organization and challenge goals...'
                      : 'Tell organizers what you enjoy building...'
                  }
                  value={values.bio}
                  onChange={(e) => setValues((cur) => ({ ...cur, bio: e.target.value }))}
                />
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 p-3.5 text-sm text-red-600 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => (step === 0 ? router.push('/login') : setStep((cur) => cur - 1))}
            >
              {step === 0 ? 'Sign in instead' : 'Back'}
            </Button>
            <Button type="button" loading={submitting} onClick={() => void handleNext()}>
              {step === 2 ? 'Create account' : 'Continue'}
            </Button>
          </div>

          <p className="text-center text-xs text-slate-500 dark:text-slate-400">
            Already have an account?{' '}
            <Link href="/login" className="text-indigo-500 hover:underline">
              Sign in
            </Link>
          </p>
        </motion.div>
      </Card>
    </main>
  );
}
