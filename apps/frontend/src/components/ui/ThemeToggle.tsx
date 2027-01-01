'use client';

import { useTheme } from 'next-themes';
import { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

/**
 * Global theme toggle powered by next-themes (single source of truth).
 * - Shows Sun icon in dark mode (click to switch to light mode).
 * - Shows Moon icon in light mode (click to switch to dark mode).
 */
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
        className="h-10 w-10 rounded-xl border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-slate-800/70 animate-pulse"
      />
    );
  }

  const isDark = resolvedTheme === 'dark';

  const handleToggle = () => {
    const nextTheme = isDark ? 'light' : 'dark';
    setTheme(nextTheme);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 active:scale-95 dark:border-indigo-500/35 dark:bg-indigo-950/80 dark:text-amber-300 dark:hover:bg-indigo-900/60"
    >
      {isDark ? (
        <Sun className="h-5 w-5 text-amber-300 fill-amber-300/20" />
      ) : (
        <Moon className="h-5 w-5 text-indigo-600 fill-indigo-600/10" />
      )}
    </button>
  );
}
