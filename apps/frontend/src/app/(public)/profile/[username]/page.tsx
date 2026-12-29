'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Award, Code2, ExternalLink, Globe, GraduationCap, Loader2, MapPin, Pencil, Trophy } from 'lucide-react';
import { useSelector } from 'react-redux';
import { api } from '../../../../services/api';
import { selectCurrentUser } from '../../../../store/authSlice';
import { Avatar } from '../../../../components/ui/Avatar';
import { Badge } from '../../../../components/ui/Badge';
import { Button } from '../../../../components/ui/Button';
import { Card } from '../../../../components/ui/Card';

export default function PublicProfilePage(): JSX.Element {
  const params = useParams();
  const identifier = String(params?.username ?? '');
  const currentUser = useSelector(selectCurrentUser);
  const [profileData, setProfileData] = useState<{ user: any; wins: any[]; totalSubmissions: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function loadProfile() {
      if (!identifier) return;
      setLoading(true);
      setError(null);
      try {
        const res = await api.get(`/api/auth/users/${encodeURIComponent(identifier)}`);
        if (active) setProfileData(res.data?.data ?? null);
      } catch (err: any) {
        if (active) setError(err?.response?.data?.message ?? 'User profile not found.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadProfile();
    return () => {
      active = false;
    };
  }, [identifier]);

  if (loading) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        <p className="text-sm text-slate-500 dark:text-slate-400">Loading profile...</p>
      </div>
    );
  }

  if (error || !profileData?.user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Profile Not Found</h1>
        <p className="mt-3 text-slate-600 dark:text-slate-400">{error ?? 'The requested profile does not exist.'}</p>
        <div className="mt-8">
          <Button asChild>
            <Link href="/innovators">Explore Innovators</Link>
          </Button>
        </div>
      </div>
    );
  }

  const { user, wins = [], totalSubmissions = 0 } = profileData;
  const isOwnProfile = Boolean(currentUser && (currentUser.id === user.id || currentUser._id === user.id));

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Card className="border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6 sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <Avatar src={user.avatar} name={user.name} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-3xl font-bold text-slate-900 dark:text-white">{user.name}</h1>
                <Badge>{user.role}</Badge>
              </div>
              {user.companyName && (
                <p className="mt-1 text-sm font-medium text-indigo-600 dark:text-indigo-400">{user.companyName}</p>
              )}
              {(user.college || user.degree || user.branch || user.graduationYear) && (
                <p className="mt-1.5 inline-flex flex-wrap items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300">
                  <GraduationCap className="h-4 w-4 text-indigo-500" />
                  <span>
                    {[user.degree, user.branch, user.graduationYear ? `Class of ${user.graduationYear}` : '']
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  {user.college && <span className="font-medium text-slate-800 dark:text-slate-100">{user.degree || user.branch ? `— ${user.college}` : user.college}</span>}
                </p>
              )}
              {user.location && (
                <p className="mt-1 inline-flex items-center gap-1 text-sm text-slate-500 dark:text-slate-400">
                  <MapPin className="h-3.5 w-3.5" /> {user.location}
                </p>
              )}
              <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
                {user.github && (
                  <a href={user.github} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-indigo-500">
                    <Code2 className="h-4 w-4" /> GitHub
                  </a>
                )}
                {user.linkedin && (
                  <a href={user.linkedin} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-indigo-500">
                    <Globe className="h-4 w-4" /> LinkedIn
                  </a>
                )}
                {user.portfolioUrl && (
                  <a href={user.portfolioUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-indigo-500">
                    <ExternalLink className="h-4 w-4" /> Portfolio
                  </a>
                )}
              </div>
            </div>
          </div>

          {isOwnProfile && (
            <Button variant="outline" size="sm" asChild>
              <Link href="/dashboard/edit-profile">
                <Pencil className="h-3.5 w-3.5" /> Edit Profile
              </Link>
            </Button>
          )}
        </div>

        <div className="mt-6 grid grid-cols-3 gap-4 border-t border-slate-200 dark:border-white/10 pt-6">
          <div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">{user.innovationScore ?? 0}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Innovation Score</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">{totalSubmissions}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Submissions</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white">{wins.length}</div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Challenge Wins</div>
          </div>
        </div>
      </Card>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <Card className="border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6 md:col-span-2">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">About</h2>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {user.bio || 'No bio added yet.'}
          </p>

          <h3 className="mt-6 flex items-center gap-2 text-lg font-bold text-slate-900 dark:text-white">
            <Trophy className="h-5 w-5 text-amber-500" /> Winning Solutions
          </h3>
          {wins.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No challenge wins yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {wins.map((win) => (
                <div
                  key={win.id}
                  className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/5 p-4"
                >
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{win.title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {win.challenge?.title ?? 'Challenge'} · Score: {win.score ?? 0}
                    </div>
                  </div>
                  <Award className="h-5 w-5 text-amber-500" />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/60 p-6">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Skills</h2>
          {Array.isArray(user.skills) && user.skills.length > 0 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {user.skills.map((skill: string) => (
                <span
                  key={skill}
                  className="rounded-full border border-indigo-500/20 bg-indigo-500/10 px-3 py-1 text-xs font-medium text-indigo-600 dark:text-indigo-300"
                >
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">No skills listed yet.</p>
          )}
        </Card>
      </div>
    </div>
  );
}
