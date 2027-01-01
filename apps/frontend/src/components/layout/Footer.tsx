/*
 * Purpose: Site footer adhering to global light/dark theme tokens.
 */

export function Footer(): JSX.Element {
  return (
    <footer className="border-t border-slate-200/80 bg-white/70 py-8 text-center text-xs text-slate-500 transition-colors dark:border-white/10 dark:bg-slate-950/60 dark:text-slate-400">
      <div className="mx-auto max-w-7xl px-6 md:px-8">
        © 2026 Open Innovation Marketplace
      </div>
    </footer>
  );
}
