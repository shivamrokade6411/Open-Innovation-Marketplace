'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Search, Bell, LogOut, User, Settings, Menu } from 'lucide-react';
import { useSelector } from 'react-redux';
import { usePathname, useRouter } from 'next/navigation';
import type { RootState } from '../../store';
import { api } from '../../services/api';
import { useSocket } from '../../hooks/useSocket';
import { ThemeToggle } from '../ui/ThemeToggle';
import { Avatar } from '../ui/Avatar';
import {
  Dropdown,
  DropdownTrigger,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
  DropdownSeparator
} from '../ui/Dropdown';
import { useAppDispatch } from '../../lib/useAppDispatch';
import { logoutThunk, clearAuth } from '../../store/authSlice';

export interface TopbarProps {
  onOpenMobileDrawer: () => void;
  onOpenNotificationsPanel?: () => void;
}

export function Topbar({ onOpenMobileDrawer, onOpenNotificationsPanel }: TopbarProps): JSX.Element {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const user = useSelector((state: RootState) => state.auth.user);
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  const [unreadCount, setUnreadCount] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const socket = useSocket('/notifications', isAuthenticated);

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
  }, [isAuthenticated, pathname]);

  useEffect(() => {
    if (!socket) return;
    const handleNew = () => setUnreadCount((c) => c + 1);
    const handleBulkRead = () => setUnreadCount(0);
    socket.on('new_notification', handleNew);
    socket.on('bulk_read', handleBulkRead);
    return () => {
      socket.off('new_notification', handleNew);
      socket.off('bulk_read', handleBulkRead);
    };
  }, [socket]);

  const handleLogout = async () => {
    try {
      await dispatch(logoutThunk());
    } finally {
      dispatch(clearAuth());
      router.push('/login');
    }
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    router.push(q ? `/challenges?search=${encodeURIComponent(q)}` : '/challenges');
  };

  const breadcrumbs = (() => {
    const parts = pathname.split('/').filter(Boolean);
    if (parts.length === 0) return ['Dashboard', 'Overview'];
    return parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1));
  })();

  return (
    <header className="sticky top-0 z-40 flex h-16 w-full items-center justify-between border-b border-slate-200/80 dark:border-white/5 bg-white/80 dark:bg-[#050f1f]/80 backdrop-blur-md px-4 md:px-8">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={onOpenMobileDrawer}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/5 md:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <nav className="hidden md:flex items-center gap-1.5 text-xs font-bold tracking-wide uppercase">
          {breadcrumbs.map((crumb, idx) => (
            <div key={idx} className="flex items-center gap-1.5">
              {idx > 0 && <span className="text-slate-400 dark:text-slate-600">/</span>}
              <span className={idx === breadcrumbs.length - 1 ? 'text-slate-900 dark:text-slate-200' : 'text-slate-400 dark:text-slate-500'}>
                {crumb}
              </span>
            </div>
          ))}
        </nav>
      </div>

      <form onSubmit={handleSearch} className="relative hidden max-w-xs w-full mx-4 md:block">
        <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-slate-400">
          <Search className="h-4 w-4" />
        </div>
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search challenges..."
          className="w-full pl-9 pr-4 py-2 text-xs font-medium rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100/70 dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
        />
      </form>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => (onOpenNotificationsPanel ? onOpenNotificationsPanel() : router.push('/notifications'))}
          aria-label="Notifications"
          className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/5 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-white dark:ring-[#050f1f]">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        <ThemeToggle />

        <div className="h-6 w-px bg-slate-200 dark:bg-white/10" />

        {user && (
          <Dropdown>
            <DropdownTrigger className="outline-none">
              <div className="flex items-center gap-2 group cursor-pointer">
                <Avatar src={user.avatar} name={user.name} size="md" />
              </div>
            </DropdownTrigger>
            <DropdownContent align="end" className="w-56 mt-2">
              <DropdownLabel>
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-bold text-slate-900 dark:text-white truncate">{user.name}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400 font-medium truncate lowercase">{user.email}</span>
                </div>
              </DropdownLabel>
              <DropdownSeparator />
              <DropdownItem onSelect={() => router.push('/profile')}>
                <User className="h-4 w-4 text-slate-400" />
                <span>My Profile</span>
              </DropdownItem>
              <DropdownItem onSelect={() => router.push('/settings')}>
                <Settings className="h-4 w-4 text-slate-400" />
                <span>Settings</span>
              </DropdownItem>
              <DropdownSeparator />
              <DropdownItem onSelect={() => void handleLogout()} className="text-red-500 focus:bg-red-500/10 font-bold">
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </DropdownItem>
            </DropdownContent>
          </Dropdown>
        )}
      </div>
    </header>
  );
}
