'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSelector } from 'react-redux';
import { useAppDispatch } from '../../../lib/useAppDispatch';
import { RootState } from '../../../store';
import { updateProfileThunk } from '../../../store/authSlice';
import { api } from '../../../services/api';
import { Avatar } from '../../../components/ui/Avatar';
import { Button } from '../../../components/ui/Button';
import { Input } from '../../../components/ui/Input';
import { User, Mail, Shield, Sparkles, Check, AlertCircle, Loader2, Lock } from 'lucide-react';
import toast from 'react-hot-toast';

export default function SettingsPage(): JSX.Element {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { user, isAuthenticated, isLoading } = useSelector((state: RootState) => state.auth);

  const [name, setName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bio, setBio] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || newPassword.length < 8) {
      toast.error('Enter your current password and a new password (min 8 characters).');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      toast.error('New passwords do not match.');
      return;
    }
    setChangingPassword(true);
    try {
      await api.post('/api/auth/change-password', { currentPassword, newPassword });
      toast.success('Password updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update password.');
    } finally {
      setChangingPassword(false);
    }
  };

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push('/login');
    }
  }, [isLoading, isAuthenticated, router]);

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setAvatarUrl(user.avatar || (user as any).avatarUrl || '');
      setBio((user as any).bio || '');
    }
  }, [user]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Name cannot be empty');
      return;
    }

    setIsSaving(true);
    setSaveSuccess(false);

    try {
      await dispatch(
        updateProfileThunk({
          name: name.trim(),
          avatar: avatarUrl.trim() || undefined,
          ...({ avatarUrl: avatarUrl.trim() || undefined, bio: bio.trim() } as any),
        })
      ).unwrap();

      toast.success('Profile updated successfully!');
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update profile');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading || !user) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center text-slate-900 dark:text-white">
        <Loader2 className="h-9 w-9 text-purple-500 animate-spin" />
        <p className="mt-4 text-sm font-medium text-slate-400">Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0a0a0f] text-slate-900 dark:text-slate-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div>
          <h1 className="text-3xl font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
            <span className="bg-gradient-to-r from-purple-400 to-blue-500 bg-clip-text text-transparent">
              Account Settings
            </span>
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Manage your personal profile information, security, and preferences.
          </p>
        </div>

        {/* Profile Card */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/90 dark:bg-slate-900/60 backdrop-blur-xl p-6 sm:p-8 shadow-2xl space-y-8">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 pb-8 border-b border-slate-200 dark:border-white/10">
            <div className="relative group">
              <Avatar
                src={avatarUrl || user.avatar || (user as any).avatarUrl}
                avatarUrl={avatarUrl || (user as any).avatarUrl}
                name={name || user.name}
                email={user.email}
                size="xl"
                className="ring-4 ring-purple-500/20 shadow-xl"
              />
            </div>
            <div className="text-center sm:text-left space-y-1">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center justify-center sm:justify-start gap-2">
                {user.name}
                <span className="text-xs px-2.5 py-0.5 rounded-full font-semibold uppercase tracking-wider bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  {user.role}
                </span>
              </h2>
              <p className="text-sm text-slate-400">{user.email}</p>
              <p className="text-xs text-slate-500 pt-1">
                Avatar automatically generates your initials (<span className="text-purple-400 font-mono font-bold">JD / MJ</span>) when no image URL is provided.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Full Name */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-600 dark:text-slate-300">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <Input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. John Doe"
                    className="pl-10 bg-white dark:bg-slate-950/70 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-500 focus:border-purple-500"
                    required
                  />
                </div>
              </div>

              {/* Email (Read only) */}
              <div className="space-y-2">
                <label className="block text-sm font-semibold text-slate-600 dark:text-slate-300">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-3 h-4 w-4 text-slate-500" />
                  <Input
                    type="email"
                    value={user.email}
                    disabled
                    className="pl-10 bg-slate-100 dark:bg-slate-950/40 border-slate-200 dark:border-white/5 text-slate-400 cursor-not-allowed"
                  />
                </div>
              </div>
            </div>

            {/* Avatar URL */}
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-between">
                <span>Avatar Image URL</span>
                <span className="text-xs font-normal text-slate-500">Optional</span>
              </label>
              <div className="relative">
                <Sparkles className="absolute left-3.5 top-3 h-4 w-4 text-purple-400" />
                <Input
                  type="url"
                  value={avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  placeholder="https://example.com/avatar.jpg"
                  className="pl-10 bg-white dark:bg-slate-950/70 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-500 focus:border-purple-500"
                />
              </div>
              <p className="text-xs text-slate-500">
                Leave empty to use dynamic gradient avatar initials.
              </p>
            </div>

            {/* Bio */}
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-slate-600 dark:text-slate-300 flex items-center justify-between">
                <span>Bio / Summary</span>
                <span className="text-xs font-normal text-slate-500">Optional</span>
              </label>
              <textarea
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                placeholder="A brief overview about you or your work..."
                className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-slate-950/70 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none focus:border-purple-500 transition-colors text-sm"
              />
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-white/10">
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-semibold px-6 shadow-lg shadow-purple-900/30"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    Saving...
                  </>
                ) : saveSuccess ? (
                  <>
                    <Check className="h-4 w-4 mr-2 text-emerald-400" />
                    Saved!
                  </>
                ) : (
                  'Save Changes'
                )}
              </Button>
            </div>
          </form>
        </div>

        {/* Security / Change Password Card */}
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white/90 dark:bg-slate-900/60 backdrop-blur-xl p-6 sm:p-8 shadow-2xl space-y-6">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Lock className="h-5 w-5 text-indigo-400" /> Security & Password
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Updating your password will revoke all other active sessions.
            </p>
          </div>
          <form onSubmit={(e) => void handlePasswordChange(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">Current Password</label>
              <Input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="bg-white dark:bg-slate-950/70 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">New Password</label>
                <Input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="bg-white dark:bg-slate-950/70 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-600 dark:text-slate-300">Confirm New Password</label>
                <Input
                  type="password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="bg-white dark:bg-slate-950/70 border-slate-200 dark:border-white/10 text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button type="submit" loading={changingPassword}>
                Update Password
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
