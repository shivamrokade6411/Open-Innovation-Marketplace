/*
 * Purpose: Type stubs retained only for legacy unused components.
 * All mock datasets have been removed in favor of real MongoDB APIs.
 */

export interface NotificationData {
  id: string;
  title?: string;
  text: string;
  type: 'challenge' | 'submission' | 'message' | 'payment' | 'system';
  read: boolean;
  date: string;
}

export interface RecentActivity {
  id: string;
  user: {
    name: string;
    email: string;
    avatar: string;
  };
  action: string;
  amount: number;
  status: 'success' | 'pending' | 'failed';
  date: string;
}

export interface LeaderboardEntry {
  id: string;
  rank: number;
  name: string;
  avatar?: string;
  score: number;
  wins: number;
  submissions: number;
  change: 'flat' | 'up' | 'down';
}

export interface MockTask {
  id: string;
  label: string;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
}

export const initialNotifications: NotificationData[] = [];
export const initialTasks: MockTask[] = [];
export const revenueData: Array<{ month: string; revenue: number; target: number }> = [];
export const userGrowthData: Array<{ month: string; users: number }> = [];
export const trafficSourceData: Array<{ name: string; value: number; color: string }> = [];
export const recentActivity: RecentActivity[] = [];
export const leaderboardData: LeaderboardEntry[] = [];
