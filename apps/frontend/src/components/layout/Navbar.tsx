'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { useAppDispatch } from '../../lib/useAppDispatch';
import { logoutThunk, clearAuth } from '../../store/authSlice';
import { RootState } from '../../store';
import { ThemeToggle } from '../ui/ThemeToggle';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator,
} from '../ui/Dropdown';
import { LayoutDashboard, User, Settings, LogOut, Menu, X } from 'lucide-react';

export function Navbar(): JSX.Element {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  const isLoading = useSelector((state: RootState) => state.auth.isLoading);
  const refreshToken = useSelector((state: RootState) => state.auth.refreshToken);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      if (refreshToken) {
        await dispatch(logoutThunk(refreshToken));
      }
    } catch (err) {
      console.error('Logout failed:', err);
    } finally {
      dispatch(clearAuth());
      setMobileMenuOpen(false);
      router.push('/login');
    }
  };

  const getDashboardPath = (role?: string) => {
    if (role === 'admin') return '/admin/dashboard';
    if (role === 'company') return '/company/dashboard';
    return '/dashboard';
  };

  const navigateTo = (path: string) => {
    setMobileMenuOpen(false);
    router.push(path);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/80 bg-white/80 backdrop-blur-md dark:border-white/5 dark:bg-[#0a0a0f]/80 transition-colors">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-3.5 md:px-8">
        {/* Brand Logo */}
        <Link
          href="/"
          onClick={() => setMobileMenuOpen(false)}
          className="text-lg sm:text-xl font-black tracking-tight bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-400 bg-clip-text text-transparent hover:opacity-90 transition-opacity"
        >
          Open Innovation Marketplace
        </Link>

        {/* Desktop Navigation Links */}
        <div className="flex items-center gap-6">
          <nav className="hidden gap-8 md:flex items-center">
            <Link
              href="/challenges"
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-cyan-400 transition-colors"
            >
              Challenges
            </Link>
            <Link
              href="/companies"
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-cyan-400 transition-colors"
            >
              Companies
            </Link>
            <Link
              href="/blog"
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-cyan-400 transition-colors"
            >
              Blog
            </Link>
            <Link
              href={isAuthenticated ? getDashboardPath(user?.role) : '/dashboard'}
              className="text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-cyan-400 transition-colors"
            >
              Dashboard
            </Link>
          </nav>

          <div className="h-6 w-px bg-slate-200 dark:bg-white/10 hidden md:block" />

          {/* Desktop Auth & Actions */}
          <div className="hidden md:flex items-center gap-4">
            <ThemeToggle />

            {isLoading ? (
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-full bg-slate-200 dark:bg-slate-800 animate-pulse" />
              </div>
            ) : isAuthenticated && user ? (
              <Dropdown>
                <DropdownTrigger asChild>
                  <button
                    type="button"
                    className="relative rounded-full outline-none ring-offset-2 ring-offset-white dark:ring-offset-[#0a0a0f] focus-visible:ring-2 focus-visible:ring-purple-500 hover:ring-2 hover:ring-purple-400/50 transition-all duration-200 cursor-pointer"
                    aria-label="Open user menu"
                  >
                    <Avatar
                      src={user.avatar || (user as { avatarUrl?: string }).avatarUrl}
                      avatarUrl={(user as { avatarUrl?: string }).avatarUrl}
                      name={user.name}
                      email={user.email}
                      size="sm"
                    />
                  </button>
                </DropdownTrigger>
                <DropdownContent align="end" className="w-60 mt-2">
                  <DropdownLabel className="px-3 py-2.5">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-sm font-bold text-slate-800 dark:text-white truncate">
                        {user.name}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate lowercase">
                        {user.email}
                      </span>
                      {user.role && (
                        <span className="w-fit self-start mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-800/40">
                          {user.role}
                        </span>
                      )}
                    </div>
                  </DropdownLabel>
                  <DropdownSeparator />
                  <DropdownItem onSelect={() => navigateTo('/profile')} onClick={() => navigateTo('/profile')}>
                    <User className="h-4 w-4 text-purple-500" />
                    <span>My Profile</span>
                  </DropdownItem>
                  <DropdownItem onSelect={() => navigateTo(getDashboardPath(user.role))} onClick={() => navigateTo(getDashboardPath(user.role))}>
                    <LayoutDashboard className="h-4 w-4 text-blue-500" />
                    <span>Dashboard</span>
                  </DropdownItem>
                  <DropdownItem onSelect={() => navigateTo('/settings')} onClick={() => navigateTo('/settings')}>
                    <Settings className="h-4 w-4 text-slate-450 dark:text-slate-400" />
                    <span>Settings</span>
                  </DropdownItem>
                  <DropdownSeparator />
                  <DropdownItem
                    onSelect={handleLogout}
                    onClick={handleLogout}
                    className="text-red-600 dark:text-red-400 focus:bg-red-50 dark:focus:bg-red-950/40 focus:text-red-600 dark:focus:text-red-400 font-semibold cursor-pointer"
                  >
                    <LogOut className="h-4 w-4 text-red-500 dark:text-red-400" />
                    <span>Log Out</span>
                  </DropdownItem>
                </DropdownContent>
              </Dropdown>
            ) : (
              <div className="flex items-center gap-3">
                <Button variant="ghost" size="sm" onClick={() => router.push('/login')}>
                  Log In
                </Button>
                <Button variant="primary" size="sm" onClick={() => router.push('/register')}>
                  Sign Up
                </Button>
              </div>
            )}
          </div>

          {/* Mobile Right Bar: ThemeToggle + Hamburger */}
          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-white/5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer/Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-[#0a0a0f]/95 backdrop-blur-xl px-4 py-6 space-y-5 animate-in slide-in-from-top-3 duration-200">
          {/* Authenticated User Banner on Mobile */}
          {isAuthenticated && user && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-100/70 dark:bg-white/5 border border-slate-200/60 dark:border-white/10">
              <Avatar
                src={user.avatar || (user as { avatarUrl?: string }).avatarUrl}
                avatarUrl={(user as { avatarUrl?: string }).avatarUrl}
                name={user.name}
                email={user.email}
                size="md"
              />
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold text-slate-800 dark:text-white truncate">
                  {user.name}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400 truncate lowercase">
                  {user.email}
                </span>
              </div>
            </div>
          )}

          {/* Nav Links */}
          <nav className="flex flex-col space-y-1">
            <Link
              href="/challenges"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white transition-colors"
            >
              Challenges
            </Link>
            <Link
              href="/companies"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white transition-colors"
            >
              Companies
            </Link>
            <Link
              href="/blog"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white transition-colors"
            >
              Blog
            </Link>
            <Link
              href={isAuthenticated ? getDashboardPath(user?.role) : '/dashboard'}
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white transition-colors"
            >
              Dashboard
            </Link>

            {isAuthenticated && user && (
              <>
                <div className="my-2 border-t border-slate-200 dark:border-white/5" />
                <Link
                  href="/profile"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white transition-colors"
                >
                  <User className="h-5 w-5 text-purple-500" />
                  <span>My Profile</span>
                </Link>
                <Link
                  href={getDashboardPath(user.role)}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white transition-colors"
                >
                  <LayoutDashboard className="h-5 w-5 text-blue-500" />
                  <span>Dashboard</span>
                </Link>
                <Link
                  href="/settings"
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white transition-colors"
                >
                  <Settings className="h-5 w-5 text-slate-400" />
                  <span>Settings</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex items-center gap-3 w-full text-left px-3 py-2.5 rounded-lg text-base font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                >
                  <LogOut className="h-5 w-5" />
                  <span>Log Out</span>
                </button>
              </>
            )}
          </nav>

          {/* Unauthenticated Actions on Mobile */}
          {!isAuthenticated && !isLoading && (
            <div className="flex flex-col gap-2 pt-2 border-t border-slate-200 dark:border-white/5">
              <Button
                variant="ghost"
                className="w-full justify-center"
                onClick={() => {
                  setMobileMenuOpen(false);
                  router.push('/login');
                }}
              >
                Log In
              </Button>
              <Button
                variant="primary"
                className="w-full justify-center"
                onClick={() => {
                  setMobileMenuOpen(false);
                  router.push('/register');
                }}
              >
                Sign Up
              </Button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
