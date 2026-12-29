'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { Loader2 } from 'lucide-react';
import { EditProfileForm } from '../../../../components/profile/EditProfileForm';
import type { RootState } from '../../../../store';

export default function EditProfilePage() {
  const router = useRouter();
  const { user, isAuthenticated, initialized } = useSelector((state: RootState) => state.auth);

  useEffect(() => {
    if (initialized && !isAuthenticated) {
      router.replace('/login?next=/dashboard/edit-profile');
    }
  }, [initialized, isAuthenticated, router]);

  if (!initialized || !user) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Edit Profile</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Update your public profile details, skills, and portfolio links.
        </p>
      </div>

      <EditProfileForm
        user={{
          id: user.id ?? user._id ?? '',
          name: user.name,
          email: user.email,
          role: user.role,
          avatar: user.avatar,
          bio: user.bio,
          location: user.location,
          college: user.college,
          degree: user.degree,
          branch: user.branch,
          graduationYear: user.graduationYear,
          skills: user.skills,
          githubUrl: user.github,
          linkedinUrl: user.linkedin,
          portfolioUrl: user.portfolioUrl,
          companyName: user.companyName,
          industry: user.industry
        }}
      />
    </div>
  );
}
