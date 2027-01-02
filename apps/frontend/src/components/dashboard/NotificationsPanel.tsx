'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Check, ShieldAlert, Loader2, ExternalLink } from 'lucide-react';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import { api } from '../../services/api';
import { useSocket } from '../../hooks/useSocket';
import { Button } from '../ui/Button';

export interface NotificationsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

interface LiveNotification {
  _id: string;
  type: string;
  title: string;
  body: string;
  isRead: boolean;
  priority?: string;
  data?: {
    kind?: string;
    loginActivityId?: string;
    role?: string;
    userName?: string;
  };
  createdAt: string;
}

export function NotificationsPanel({ isOpen, onClose }: NotificationsPanelProps): JSX.Element {
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  const socket = useSocket('/notifications', isAuthenticated);
  const [notifications, setNotifications] = useState<LiveNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    let active = true;
    setLoading(true);
    api
      .get('/api/notifications?limit=10')
      .then((res) => {
        if (!active) return;
        setNotifications(res.data?.data ?? []);
        setUnreadCount(Number(res.data?.meta?.unreadCount ?? 0));
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, isAuthenticated]);

  useEffect(() => {
    if (!socket) return;
    const handleNew = (notif: LiveNotification) => {
      setNotifications((prev) => {
        if (notif._id && prev.some((n) => n._id === notif._id)) return prev;
        setUnreadCount((c) => c + (notif.isRead ? 0 : 1));
        return [notif, ...prev].slice(0, 10);
      });
    };
    const handleBulkRead = () => {
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    };
    socket.on('new_notification', handleNew);
    socket.on('bulk_read', handleBulkRead);
    return () => {
      socket.off('new_notification', handleNew);
      socket.off('bulk_read', handleBulkRead);
    };
  }, [socket]);

  const handleMarkRead = async (id: string) => {
    try {
      const res = await api.patch(`/api/notifications/${id}/read`);
      setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      setUnreadCount(Number(res.data?.meta?.unreadCount ?? Math.max(0, unreadCount - 1)));
    } catch {
      // Ignore transient error
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/api/notifications/read-all');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore transient error
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.4 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className="fixed bottom-0 right-0 top-0 z-50 flex w-full max-w-[360px] flex-col bg-white dark:bg-surface-dark border-l border-slate-200 dark:border-white/5 shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-baseline gap-2">
                <h3 className="text-lg font-black text-slate-800 dark:text-white uppercase font-mono">
                  Notifications
                </h3>
                {unreadCount > 0 && (
                  <span className="text-xs font-mono font-bold text-primary">
                    ({unreadCount} new)
                  </span>
                )}
              </div>
              <button
                onClick={onClose}
                aria-label="Close notifications panel"
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 dark:bg-surface-card-dark text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-white/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {unreadCount > 0 && (
              <div className="mb-4">
                <Button
                  variant="ghost"
                  size="sm"
                  leftIcon={<Check className="h-4 w-4" />}
                  onClick={() => void handleMarkAllRead()}
                  className="w-full text-xs font-bold uppercase tracking-wider text-primary bg-primary/5 hover:bg-primary/10 rounded-xl"
                >
                  Mark all read
                </Button>
              </div>
            )}

            <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
              {loading ? (
                <div className="flex items-center justify-center h-40 text-slate-400">
                  <Loader2 className="h-5 w-5 animate-spin mr-2" /> Loading...
                </div>
              ) : notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-48 text-center text-slate-400">
                  <p className="text-sm font-semibold">All caught up!</p>
                </div>
              ) : (
                notifications.map((n) => {
                  const isSecurityAlert =
                    n.data?.kind === 'security_login' || n.data?.kind === 'security_login_alert';
                  return (
                    <div
                      key={n._id}
                      className={`rounded-xl border p-3.5 text-xs transition ${
                        n.isRead
                          ? 'border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.02]'
                          : 'border-indigo-500/40 bg-indigo-500/5 dark:bg-indigo-500/10'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          {isSecurityAlert && <ShieldAlert className="h-3.5 w-3.5 text-indigo-500 shrink-0" />}
                          <span>{n.title}</span>
                        </div>
                        {!n.isRead && (
                          <button
                            type="button"
                            onClick={() => void handleMarkRead(n._id)}
                            className="text-[10px] font-semibold text-indigo-500 hover:underline shrink-0"
                          >
                            Read
                          </button>
                        )}
                      </div>
                      {n.body && (
                        <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                          {n.body}
                        </p>
                      )}
                      {isSecurityAlert && n.data?.loginActivityId && (
                        <Link
                          href={`/admin?tab=security&activityId=${encodeURIComponent(n.data.loginActivityId)}`}
                          onClick={onClose}
                          className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-500 hover:underline"
                        >
                          View login record <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                      <div className="mt-1.5 text-[10px] text-slate-400">
                        {new Intl.DateTimeFormat('en-IN', {
                          timeZone: 'Asia/Kolkata',
                          dateStyle: 'medium',
                          timeStyle: 'short',
                          hour12: true
                        }).format(new Date(n.createdAt))}{' '}
                        IST
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-4 mt-2 border-t border-slate-200 dark:border-white/10">
              <Link
                href="/notifications"
                onClick={onClose}
                className="block w-full text-center text-xs font-semibold text-indigo-500 hover:underline"
              >
                View all notifications
              </Link>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
