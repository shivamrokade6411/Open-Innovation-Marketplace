'use client';

import { useState, useEffect, type MouseEvent } from 'react';
import { Bookmark, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { api } from '../../services/api';
import { selectIsAuthenticated } from '../../store/authSlice';

interface SaveChallengeButtonProps {
  slug: string;
  challengeId?: string;
}

export function SaveChallengeButton({ slug, challengeId }: SaveChallengeButtonProps): JSX.Element {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const targetId = challengeId ?? slug;
  const isValidMongoId = /^[a-f\d]{24}$/i.test(targetId);
  const [isSaved, setIsSaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    async function checkStatus() {
      if (!isAuthenticated || !isValidMongoId) {
        if (active) setChecking(false);
        return;
      }
      try {
        const res = await api.get(`/api/dashboards/challenges/${targetId}/save`);
        if (active && res.data?.data) {
          setIsSaved(Boolean(res.data.data.saved));
        }
      } catch {
        // Ignore silent status check errors
      } finally {
        if (active) setChecking(false);
      }
    }
    void checkStatus();
    return () => {
      active = false;
    };
  }, [targetId, isAuthenticated, isValidMongoId]);

  const handleToggle = async (e: MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!isAuthenticated) {
      toast.error('Please sign in to save challenges.');
      return;
    }
    if (!isValidMongoId) {
      toast.error('Unable to bookmark this challenge.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post(`/api/dashboards/challenges/${targetId}/save`);
      const nextSaved = Boolean(res.data?.saved ?? res.data?.data?.saved);
      setIsSaved(nextSaved);
      toast.success(nextSaved ? 'Challenge saved to your dashboard!' : 'Challenge removed from saved list.');
    } catch {
      toast.error('Failed to update bookmark status.');
    } finally {
      setLoading(false);
    }
  };

  if (checking && isAuthenticated) {
    return (
      <button
        disabled
        className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/5 px-4 text-xs font-semibold text-slate-400"
      >
        <Loader2 className="h-3.5 w-3.5 animate-spin" /> Save
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => void handleToggle(e)}
      disabled={loading}
      className={`flex h-10 items-center justify-center gap-1.5 rounded-xl border px-4 text-xs font-semibold transition ${
        isSaved
          ? 'border-indigo-500/40 bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
          : 'border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/10'
      }`}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        <Bookmark className={`h-3.5 w-3.5 ${isSaved ? 'fill-current' : ''}`} />
      )}
      <span>{isSaved ? 'Saved' : 'Save'}</span>
    </button>
  );
}
