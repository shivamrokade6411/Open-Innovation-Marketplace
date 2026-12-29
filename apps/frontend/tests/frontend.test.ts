import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const srcRoot = path.resolve(__dirname, '../src');

function read(relPath: string): string {
  return fs.readFileSync(path.join(srcRoot, relPath), 'utf8');
}

describe('Frontend Security & Architecture Checks', () => {
  it('does not allow selecting admin role on public registration page', () => {
    const registerPage = read('app/(auth)/register/page.tsx');
    assert.equal(registerPage.includes("'admin'"), false);
    assert.equal(registerPage.includes('"admin"'), false);
    assert.ok(registerPage.includes("'innovator'"));
    assert.ok(registerPage.includes("'company'"));
  });

  it('uses HTTP-only cookies instead of localStorage JWT storage', () => {
    const apiClient = read('services/api.ts');
    const authSlice = read('store/authSlice.ts');
    assert.equal(/localStorage\.(get|set|remove)Item/.test(apiClient), false);
    assert.equal(/localStorage\.(get|set|remove)Item/.test(authSlice), false);
    assert.ok(apiClient.includes('withCredentials: true'));
    assert.ok(authSlice.includes("credentials: 'include'"));
  });

  it('does not use dead NextAuth useSession() on active admin/save/workspace/dashboard pages', () => {
    for (const file of [
      'app/(protected)/admin/AdminPanelPage.tsx',
      'components/challenges/SaveChallengeButton.tsx',
      'app/(protected)/workspace/[submissionId]/page.tsx',
      'app/(protected)/dashboard/DashboardPage.tsx',
      'app/providers.tsx'
    ]) {
      assert.equal(read(file).includes('next-auth/react'), false, `${file} still imports next-auth/react`);
    }
  });

  it('mounts global Toaster in providers', () => {
    assert.ok(read('app/providers.tsx').includes('<Toaster'));
  });

  it('protects workspace, tracker, submit, and admin routes in middleware', () => {
    const mw = read('middleware.ts');
    for (const prefix of ['/dashboard', '/company', '/admin', '/messages', '/notifications', '/certificates', '/settings', '/workspace', '/tracker']) {
      assert.ok(mw.includes(prefix), `middleware.ts missing ${prefix}`);
    }
    assert.ok(mw.includes('refreshToken'));
  });

  it('contains no hardcoded mock socket token or fake admin fallback user', () => {
    assert.equal(read('app/(protected)/workspace/[submissionId]/page.tsx').includes('mock-session-or-jwt'), false);
    for (const file of [
      'components/layout/Sidebar.tsx',
      'components/layout/Topbar.tsx',
      'components/layout/MobileDrawer.tsx',
      'components/dashboard/WelcomeBanner.tsx'
    ]) {
      assert.equal(read(file).includes('Shivam Rokade'), false, `${file} still has hardcoded fallback user`);
    }
  });

  it('contains no Prisma imports in active public challenge/profile detail pages', () => {
    assert.equal(read('app/(public)/challenges/[slug]/page.tsx').includes('prisma'), false);
    assert.equal(read('app/(public)/profile/[username]/page.tsx').includes('prisma'), false);
    assert.equal(read('app/(protected)/dashboard/edit-profile/page.tsx').includes('prisma'), false);
  });

  it('fixes Sidebar navigation links to real app routes', () => {
    const sidebar = read('components/layout/Sidebar.tsx');
    assert.equal(sidebar.includes('/dashboard/challenges'), false);
    assert.equal(sidebar.includes('/dashboard/settings'), false);
    assert.ok(sidebar.includes("href: '/challenges'"));
    assert.ok(sidebar.includes("href: '/settings'"));
    assert.ok(sidebar.includes("href: '/messages'"));
    assert.ok(sidebar.includes("href: '/notifications'"));
  });

  it('removes mock data and redirects duplicate legacy pages', () => {
    const mockData = read('lib/mockData.ts');
    assert.equal(mockData.includes('Mia Khalifa'), false);
    assert.equal(mockData.includes('Tony Stark'), false);
    assert.ok(read('app/(protected)/admin/dashboard/page.tsx').includes("redirect('/admin')"));
    assert.ok(read('app/public/page.tsx').includes("redirect('/')"));
  });
});
