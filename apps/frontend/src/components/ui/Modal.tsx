/*
 * Purpose: Modal primitive adhering to global light/dark theme tokens.
 */

import type { ReactNode } from 'react';

export function Modal({ open, title, children }: { open: boolean; title: string; children: ReactNode }): JSX.Element | null {
  if (!open) {
    return null;
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-white/10 dark:bg-slate-900 dark:text-slate-100">
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">{title}</h2>
        {children}
      </div>
    </div>
  );
}
