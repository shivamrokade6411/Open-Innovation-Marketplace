'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { Loader2 } from 'lucide-react';
import type { RootState } from '../../../../store';

export default function DashboardProfileRedirect(): JSX.Element {
  const router = useRouter();
  const { user, isAuthenticated, initialized } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    if (!initialized) return;
    const userId = user?.id ?? user?._id;
    if (isAuthenticated && userId) {
      router.replace(`/profile/${userId}`);
    } else {
      router.replace('/login');
    }
  }, [user, isAuthenticated, initialized, router]);

  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-slate-900 dark:text-white">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      <p className="mt-4 text-slate-500 dark:text-slate-400">Loading your profile...</p>
    </div>
  );
}
