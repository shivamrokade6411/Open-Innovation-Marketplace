'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, Loader2, ShieldAlert, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { useSelector } from 'react-redux';
import { api } from '../../../services/api';
import { useSocket } from '../../../hooks/useSocket';
import { selectIsAuthenticated } from '../../../store/authSlice';
import { Button } from '../../../components/ui/Button';
import { Card } from '../../../components/ui/Card';

interface NotificationRecord {
  _id: string;
  type: string;
  title: string;
  body: string;
  data?: {
    kind?: string;
    loginActivityId?: string;
    role?: string;
    userName?: string;
  };
  isRead: boolean;
  priority?: string;
  createdAt: string;
}

export default function NotificationsPage(): JSX.Element {
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const socket = useSocket('/notifications', isAuthenticated);
  const [items, setItems] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadNotifications = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get('/api/notifications?limit=50');
      setItems(res.data?.data ?? []);
      setUnreadCount(Number(res.data?.meta?.unreadCount ?? 0));
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadNotifications();
  }, []);

  useEffect(() => {
    if (!socket) return;
    const handleNew = (notif: NotificationRecord) => {
      setItems((prev) => {
        if (notif._id && prev.some((n) => n._id === notif._id)) return prev;
        setUnreadCount((c) => c + (notif.isRead ? 0 : 1));
        return [notif, ...prev];
      });
    };
    const handleRead = (data: { notificationId?: string }) => {
      if (!data?.notificationId) return;
      setItems((prev) => prev.map((n) => (n._id === data.notificationId ? { ...n, isRead: true } : n)));
    };
    const handleBulkRead = () => {
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    };
    socket.on('new_notification', handleNew);
    socket.on('notification_read', handleRead);
    socket.on('bulk_read', handleBulkRead);
    return () => {
      socket.off('new_notification', handleNew);
      socket.off('notification_read', handleRead);
      socket.off('bulk_read', handleBulkRead);
    };
  }, [socket]);

  const handleMarkRead = async (id: string) => {
    try {
      const res = await api.patch(`/api/notifications/${id}/read`);
      setItems((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
      setUnreadCount(Number(res.data?.meta?.unreadCount ?? Math.max(0, unreadCount - 1)));
    } catch {
      toast.error('Failed to mark notification as read.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/api/notifications/read-all');
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('All notifications marked as read.');
    } catch {
      toast.error('Failed to mark all as read.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await api.delete(`/api/notifications/${id}`);
      setItems((prev) => prev.filter((n) => n._id !== id));
      setUnreadCount(Number(res.data?.meta?.unreadCount ?? unreadCount));
    } catch {
      toast.error('Failed to delete notification.');
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">Notifications</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}` : 'You are all caught up'}
          </p>
        </div>
        {unreadCount > 0 && (
          <Button variant="secondary" size="sm" onClick={() => void handleMarkAllRead()}>
            <CheckCheck className="h-4 w-4" /> Mark all read
          </Button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
        </div>
      ) : error ? (
        <Card className="p-6 text-center text-red-500">{error}</Card>
      ) : items.length === 0 ? (
        <Card className="flex flex-col items-center justify-center p-12 text-center border border-slate-200 dark:border-white/10">
          <Bell className="h-10 w-10 text-slate-400" />
          <h2 className="mt-4 text-lg font-semibold text-slate-900 dark:text-white">No notifications yet</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Updates on your submissions, messages, and challenges will appear here in real time.
          </p>
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Card
              key={item._id}
              className={`flex items-start justify-between gap-4 border p-4 transition ${
                item.isRead
                  ? 'border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900/40'
                  : 'border-indigo-500/40 bg-indigo-500/5 dark:bg-indigo-500/10'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  {!item.isRead && <span className="h-2 w-2 rounded-full bg-indigo-500 shrink-0" />}
                  <span className="font-semibold text-slate-900 dark:text-white">{item.title}</span>
                  <span className="rounded-full bg-slate-200 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600 dark:text-slate-300">
                    {item.type}
                  </span>
                </div>
                {item.body && <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{item.body}</p>}
                {item.data?.loginActivityId &&
                  (item.data.kind === 'security_login' || item.data.kind === 'security_login_alert') && (
                    <Link
                      href={`/admin?tab=security&activityId=${encodeURIComponent(item.data.loginActivityId)}`}
                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-500 hover:text-indigo-400 hover:underline"
                    >
                      <ShieldAlert className="h-3.5 w-3.5" /> Open login record in Security Center
                    </Link>
                  )}
                <p className="mt-2 text-xs text-slate-400">
                  {new Intl.DateTimeFormat('en-IN', {
                    timeZone: 'Asia/Kolkata',
                    dateStyle: 'medium',
                    timeStyle: 'short',
                    hour12: true
                  }).format(new Date(item.createdAt))}{' '}
                  IST
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {!item.isRead && (
                  <Button variant="ghost" size="sm" onClick={() => void handleMarkRead(item._id)}>
                    Mark read
                  </Button>
                )}
                <button
                  type="button"
                  aria-label="Delete notification"
                  onClick={() => void handleDelete(item._id)}
                  className="rounded-lg p-2 text-slate-400 hover:bg-red-500/10 hover:text-red-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </main>
  );
}
