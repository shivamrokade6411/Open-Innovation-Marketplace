/*
 * Purpose: Public landing page for the app root (supports light and dark modes).
 */

export default function HomePage() {
  return (
    <main className="min-h-screen bg-slate-50 px-6 py-20 text-slate-900 transition-colors dark:bg-slate-950 dark:text-white">
      <div className="mx-auto max-w-5xl">
        <p className="mb-6 text-sm font-medium uppercase tracking-[0.25em] text-violet-600 dark:text-violet-300">
          Open Innovation Marketplace
        </p>

        <h1 className="max-w-3xl text-5xl font-black leading-tight tracking-tight md:text-7xl">
          Build, launch, and scale ideas together.
        </h1>

        <p className="mt-6 max-w-2xl text-lg text-slate-600 dark:text-slate-300 md:text-xl">
          Discover challenges, collaborate with innovators, and turn bold concepts into real opportunities.
        </p>

        <div className="mt-10 flex flex-wrap gap-4">
          <a
            href="/login"
            className="rounded-xl bg-gradient-to-r from-blue-500 to-violet-500 px-6 py-3 font-semibold text-white shadow-lg shadow-violet-500/30 transition hover:opacity-95"
          >
            Sign in
          </a>
          <a
            href="/register"
            className="rounded-xl border border-slate-300 bg-white px-6 py-3 font-semibold text-slate-900 transition hover:border-slate-400 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100 dark:hover:border-slate-500 dark:hover:bg-slate-800"
          >
            Create account
          </a>
        </div>

        <div className="mt-16 grid gap-6 md:grid-cols-3">
          {[
            ['Challenges', 'Explore curated innovation opportunities and solve meaningful problems.'],
            ['Teams', 'Connect with builders, founders, and domain experts in one place.'],
            ['Impact', 'Turn ideas into product-ready outcomes and measurable growth.'],
          ].map(([title, text]) => (
            <div
              key={title}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900/60"
            >
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white">{title}</h2>
              <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-300">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
