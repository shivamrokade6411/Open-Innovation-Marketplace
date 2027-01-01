'use client';

import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

export function ThemeToggle(): JSX.Element {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        aria-hidden="true"
        className="h-10 w-10 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse"
      />
    );
  }

  const isDark = resolvedTheme === 'dark';

  const handleToggle = () => {
    const nextTheme = isDark ? 'light' : 'dark';
    setTheme(nextTheme);
    // Keep DOM class immediately in sync for instant visual feedback
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', nextTheme === 'dark');
    }
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 transition-all hover:bg-slate-200 active:scale-95 dark:border-indigo-500/35 dark:bg-indigo-950/80 dark:text-white dark:hover:bg-indigo-900/60"
    >
      {isDark ? (
        <Moon className="h-5 w-5 text-white fill-white/10" />
      ) : (
        <Sun className="h-5 w-5 text-amber-500 fill-amber-500/20" />
      )}
    </button>
  );
}
