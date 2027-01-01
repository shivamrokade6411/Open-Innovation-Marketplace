'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { Bell, LayoutDashboard, User, Settings, LogOut, Menu, X } from 'lucide-react';
import { useAppDispatch } from '../../lib/useAppDispatch';
import { logoutThunk, clearAuth } from '../../store/authSlice';
import { api } from '../../services/api';
import { useSocket } from '../../hooks/useSocket';
import type { RootState } from '../../store';
import { ThemeToggle } from '../ui/ThemeToggle';
import { Avatar } from '../ui/Avatar';
import { Button } from '../ui/Button';
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator
} from '../ui/Dropdown';

export function Navbar(): JSX.Element {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  const isLoading = useSelector((state: RootState) => state.auth.isLoading);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const notifSocket = useSocket('/notifications', isAuthenticated);

  useEffect(() => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return;
    }
    let active = true;
    api
      .get('/api/notifications?unreadOnly=true&limit=1')
      .then((res) => {
        if (active) setUnreadCount(Number(res.data?.meta?.unreadCount ?? 0));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (!notifSocket) return;
    const onNew = () => setUnreadCount((c) => c + 1);
    const onBulk = () => setUnreadCount(0);
    const onRead = () => setUnreadCount((c) => Math.max(0, c - 1));
    notifSocket.on('new_notification', onNew);
    notifSocket.on('bulk_read', onBulk);
    notifSocket.on('notification_read', onRead);
    return () => {
      notifSocket.off('new_notification', onNew);
      notifSocket.off('bulk_read', onBulk);
      notifSocket.off('notification_read', onRead);
    };
  }, [notifSocket]);

  const handleLogout = async () => {
    try {
      await dispatch(logoutThunk());
    } finally {
      dispatch(clearAuth());
      setMobileMenuOpen(false);
      router.push('/login');
    }
  };

  const getDashboardPath = (role?: string) => {
    if (role === 'admin') return '/admin';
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
        <Link
          href="/"
          onClick={() => setMobileMenuOpen(false)}
          className="text-lg sm:text-xl font-black tracking-tight bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-400 bg-clip-text text-transparent hover:opacity-90 transition-opacity"
        >
          Open Innovation Marketplace
        </Link>

        <div className="flex items-center gap-6">
          <nav className="hidden gap-8 md:flex items-center">
            <Link href="/challenges" className="text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-cyan-400 transition-colors">
              Challenges
            </Link>
            <Link href="/companies" className="text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-cyan-400 transition-colors">
              Companies
            </Link>
            <Link href="/innovators" className="text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-cyan-400 transition-colors">
              Innovators
            </Link>
            <Link href="/blog" className="text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-cyan-400 transition-colors">
              Blog
            </Link>
            {isAuthenticated && (
              <>
                <Link href={getDashboardPath(user?.role)} className="text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-cyan-400 transition-colors">
                  Dashboard
                </Link>
                <Link href="/reviews" className="text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-300 dark:hover:text-cyan-400 transition-colors">
                  Reviews
                </Link>
              </>
            )}
          </nav>

          <div className="h-6 w-px bg-slate-200 dark:bg-white/10 hidden md:block" />

          <div className="hidden md:flex items-center gap-4">
            {isAuthenticated && (
              <Link
                href="/notifications"
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/10 transition-colors"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-bold text-white">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
            )}
            <ThemeToggle />

            {isLoading && !isAuthenticated ? (
              <div className="h-9 w-9 rounded-full bg-slate-200 dark:bg-slate-800 animate-pulse" />
            ) : isAuthenticated && user ? (
              <Dropdown>
                <DropdownTrigger asChild>
                  <button
                    type="button"
                    className="relative rounded-full outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 cursor-pointer"
                    aria-label="Open user menu"
                  >
                    <Avatar src={user.avatar} name={user.name} email={user.email} size="sm" />
                  </button>
                </DropdownTrigger>
                <DropdownContent align="end" className="w-60 mt-2">
                  <DropdownLabel className="px-3 py-2.5">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="text-sm font-bold text-slate-900 dark:text-white truncate">{user.name}</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate lowercase">{user.email}</span>
                      {user.role && (
                        <span className="w-fit self-start mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          {user.role}
                        </span>
                      )}
                    </div>
                  </DropdownLabel>
                  <DropdownSeparator />
                  <DropdownItem onSelect={() => navigateTo('/profile')}>
                    <User className="h-4 w-4 text-indigo-500" />
                    <span>My Profile</span>
                  </DropdownItem>
                  <DropdownItem onSelect={() => navigateTo(getDashboardPath(user.role))}>
                    <LayoutDashboard className="h-4 w-4 text-blue-500" />
                    <span>Dashboard</span>
                  </DropdownItem>
                  <DropdownItem onSelect={() => navigateTo('/settings')}>
                    <Settings className="h-4 w-4 text-slate-400" />
                    <span>Settings</span>
                  </DropdownItem>
                  <DropdownSeparator />
                  <DropdownItem onSelect={() => void handleLogout()} className="text-red-500 font-semibold cursor-pointer">
                    <LogOut className="h-4 w-4" />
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

          <div className="flex items-center gap-2 md:hidden">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-400"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200/80 dark:border-white/10 bg-white/95 dark:bg-[#0a0a0f]/95 backdrop-blur-xl px-4 py-6 space-y-5">
          {isAuthenticated && user && (
            <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-100/70 dark:bg-white/5 border border-slate-200/60 dark:border-white/10">
              <Avatar src={user.avatar} name={user.name} email={user.email} size="md" />
              <div className="flex flex-col min-w-0">
                <span className="text-sm font-bold text-slate-900 dark:text-white truncate">{user.name}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400 truncate lowercase">{user.email}</span>
              </div>
            </div>
          )}

          <nav className="flex flex-col space-y-1">
            <Link href="/challenges" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 dark:text-slate-300">
              Challenges
            </Link>
            <Link href="/companies" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 dark:text-slate-300">
              Companies
            </Link>
            <Link href="/innovators" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 dark:text-slate-300">
              Innovators
            </Link>
            <Link href="/blog" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 dark:text-slate-300">
              Blog
            </Link>
            {isAuthenticated && user && (
              <>
                <Link href={getDashboardPath(user.role)} onClick={() => setMobileMenuOpen(false)} className="px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 dark:text-slate-300">
                  Dashboard
                </Link>
                <Link href="/reviews" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 dark:text-slate-300">
                  Assigned Reviews
                </Link>
                <Link href="/notifications" onClick={() => setMobileMenuOpen(false)} className="px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 dark:text-slate-300">
                  Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
                </Link>
              </>
            )}
              <>
                <div className="my-2 border-t border-slate-200 dark:border-white/5" />
                <Link href="/profile" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 dark:text-slate-300">
                  <User className="h-5 w-5 text-indigo-500" /> My Profile
                </Link>
                <Link href={getDashboardPath(user.role)} onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 dark:text-slate-300">
                  <LayoutDashboard className="h-5 w-5 text-blue-500" /> Dashboard
                </Link>
                <Link href="/settings" onClick={() => setMobileMenuOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium text-slate-700 dark:text-slate-300">
                  <Settings className="h-5 w-5 text-slate-400" /> Settings
                </Link>
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex items-center gap-3 w-full text-left px-3 py-2.5 rounded-lg text-base font-semibold text-red-500"
                >
                  <LogOut className="h-5 w-5" /> Log Out
                </button>
              </>
            )}
          </nav>

          {!isAuthenticated && (
            <div className="flex flex-col gap-2 pt-2 border-t border-slate-200 dark:border-white/5">
              <Button variant="ghost" className="w-full" onClick={() => navigateTo('/login')}>
                Log In
              </Button>
              <Button variant="primary" className="w-full" onClick={() => navigateTo('/register')}>
                Sign Up
              </Button>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
