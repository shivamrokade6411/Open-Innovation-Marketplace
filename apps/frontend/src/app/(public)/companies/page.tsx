import { Metadata } from 'next';
import { CompanyGrid } from '../../../components/companies/CompanyGrid';
import type { Company } from '../../../components/companies/CompanyCard';

export const metadata: Metadata = {
  title: 'Companies - Open Innovation Marketplace',
  description: 'Explore verified companies and organizations launching innovation challenges.'
};

export const dynamic = 'force-dynamic';

export default async function CompaniesPage(): Promise<JSX.Element> {
  let companies: Company[] = [];
  let loadError = false;
  try {
    const backendUrl = (process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:5000').replace(/\/+$/, '');
    const res = await fetch(`${backendUrl}/api/companies`, { next: { revalidate: 60 } });
    if (res.ok) {
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        companies = json.data.map((c: any) => ({
          id: String(c._id),
          name: c.companyName,
          logoUrl: c.logo,
          description: c.description || '',
          tags: [c.industry].filter(Boolean),
          slug: c.slug || ''
        }));
      }
    } else {
      loadError = true;
    }
  } catch {
    loadError = true;
  }

  return (
    <div className="mx-auto max-w-7xl px-6 py-16 sm:py-24 lg:px-8">
      <div className="mx-auto max-w-5xl">
        <h1 className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
          Companies
        </h1>
        <p className="mt-4 text-base text-slate-600 dark:text-slate-400">
          Partner with verified organizations and startups launching innovation challenges.
        </p>
        <div className="mt-12">
          {loadError ? (
            <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-8 text-center text-sm text-red-500">
              Unable to load companies from the backend right now. Please try again shortly.
            </div>
          ) : companies.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/50 p-12 text-center">
              <p className="text-base font-semibold text-slate-900 dark:text-white">No verified companies yet</p>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Verified partner organizations will appear here once approved by an administrator.
              </p>
            </div>
          ) : (
            <CompanyGrid initialCompanies={companies} />
          )}
        </div>
      </div>
    </div>
  );
}
