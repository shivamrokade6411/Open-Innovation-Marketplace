'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { RootState } from '../../../store';
import { Loader2 } from 'lucide-react';

export default function ProfileRedirectPage(): JSX.Element {
  const router = useRouter();
  const { user, isAuthenticated, isLoading } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    if (!isLoading) {
      if (isAuthenticated && user) {
        const identifier = (user as any).username || user._id || (user as any).id;
        if (identifier) {
          router.replace(`/profile/${identifier}`);
        } else {
          router.replace('/settings');
        }
      } else {
        router.replace('/login');
      }
    }
  }, [user, isAuthenticated, isLoading, router]);

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center text-slate-900 dark:text-white">
      <Loader2 className="h-9 w-9 text-purple-500 animate-spin" />
      <p className="mt-4 text-sm font-medium text-slate-400">Loading your profile...</p>
    </div>
  );
}
