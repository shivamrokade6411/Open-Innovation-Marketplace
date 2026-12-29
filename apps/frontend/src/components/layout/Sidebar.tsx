'use client';

import {
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  Trophy,
  Award,
  Briefcase,
  MessageSquare,
  Bell,
  User,
  Settings,
  ShieldCheck,
  type LucideIcon
} from 'lucide-react';
import { useDispatch, useSelector } from 'react-redux';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import type { RootState } from '../../store';
import { toggleSidebar } from '../../store/dashboardSlice';
import { Avatar } from '../ui/Avatar';

export interface SidebarLink {
  name: string;
  href: string;
  icon: LucideIcon;
}

export const navigationLinks: SidebarLink[] = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Challenges', href: '/challenges', icon: Trophy },
  { name: 'Certificates', href: '/certificates', icon: Award },
  { name: 'Company Hub', href: '/company/dashboard', icon: Briefcase },
  { name: 'Messages', href: '/messages', icon: MessageSquare },
  { name: 'Notifications', href: '/notifications', icon: Bell },
  { name: 'Profile', href: '/profile', icon: User },
  { name: 'Settings', href: '/settings', icon: Settings }
];

export function Sidebar(): JSX.Element {
  const pathname = usePathname();
  const dispatch = useDispatch();
  const collapsed = useSelector((state: RootState) => state.dashboard.sidebarCollapsed);
  const user = useSelector((state: RootState) => state.auth.user);

  const visibleLinks = navigationLinks.filter((link) => {
    if (link.href === '/company/dashboard') {
      return user?.role === 'company' || user?.role === 'admin';
    }
    return true;
  });

  if (user?.role === 'admin') {
    visibleLinks.splice(1, 0, { name: 'Admin Panel', href: '/admin', icon: ShieldCheck });
  }

  return (
    <motion.aside
      animate={{ width: collapsed ? 76 : 240 }}
      transition={{ type: 'spring', damping: 25, stiffness: 220 }}
      className="hidden md:flex flex-col h-screen bg-white dark:bg-[#050f1f] border-r border-slate-200/80 dark:border-white/5 sticky top-0 overflow-hidden shrink-0 select-none p-4"
    >
      <div className="flex items-center justify-between mb-8 px-2 h-10 shrink-0">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-xl bg-gradient-to-r from-indigo-600 to-cyan-500 shrink-0 shadow-md" />
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.span
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.15 }}
                className="text-base font-black tracking-widest text-slate-900 dark:text-white uppercase font-mono truncate"
              >
                OIM
              </motion.span>
            )}
          </AnimatePresence>
        </Link>
      </div>

      <nav className="flex-1 space-y-1.5 overflow-y-auto pr-1">
        {visibleLinks.map((link) => {
          const Icon = link.icon;
          const isActive = pathname === link.href || (link.href !== '/' && pathname.startsWith(`${link.href}/`));

          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex items-center gap-3.5 px-3 py-2.5 rounded-xl font-semibold text-xs transition-all duration-200 ${
                isActive
                  ? 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-l-4 border-indigo-500'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!collapsed && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.15 }}
                  className="truncate"
                >
                  {link.name}
                </motion.span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="my-3 flex justify-end shrink-0">
        <button
          type="button"
          onClick={() => dispatch(toggleSidebar())}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/5 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      {user && (
        <div className="border-t border-slate-200 dark:border-white/5 pt-4 flex items-center gap-3 shrink-0">
          <Avatar src={user.avatar} name={user.name} size="md" />
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0, width: 0 }}
                animate={{ opacity: 1, width: 'auto' }}
                exit={{ opacity: 0, width: 0 }}
                transition={{ duration: 0.15 }}
                className="flex flex-col min-w-0"
              >
                <span className="text-sm font-bold text-slate-900 dark:text-white truncate leading-tight">
                  {user.name}
                </span>
                <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-widest leading-none mt-1">
                  {user.role}
                </span>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.aside>
  );
}
