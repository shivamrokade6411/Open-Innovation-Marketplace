/*
 * Purpose: Dashboard UI state slice (no mock data seeded).
 */

import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { NotificationData } from '../lib/mockData';

export interface DashboardTask {
  id: string;
  label: string;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
}

interface DashboardState {
  sidebarCollapsed: boolean;
  activeNav: string;
  dateRange: '7D' | '1M' | '3M' | '1Y';
  notifications: NotificationData[];
  tasks: DashboardTask[];
}

const initialState: DashboardState = {
  sidebarCollapsed: false,
  activeNav: 'Dashboard',
  dateRange: '1M',
  notifications: [],
  tasks: []
};

export const dashboardSlice = createSlice({
  name: 'dashboard',
  initialState,
  reducers: {
    toggleSidebar: (state) => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setActiveNav: (state, action: PayloadAction<string>) => {
      state.activeNav = action.payload;
    },
    setDateRange: (state, action: PayloadAction<'7D' | '1M' | '3M' | '1Y'>) => {
      state.dateRange = action.payload;
    },
    setNotifications: (state, action: PayloadAction<NotificationData[]>) => {
      state.notifications = action.payload;
    },
    markNotificationRead: (state, action: PayloadAction<string>) => {
      const target = state.notifications.find((n) => n.id === action.payload);
      if (target) target.read = true;
    },
    markAllNotificationsRead: (state) => {
      state.notifications.forEach((n) => {
        n.read = true;
      });
    },
    deleteNotification: (state, action: PayloadAction<string>) => {
      state.notifications = state.notifications.filter((n) => n.id !== action.payload);
    },
    addTask: (state, action: PayloadAction<{ label: string; priority: 'low' | 'medium' | 'high' }>) => {
      state.tasks.unshift({
        id: String(Date.now()),
        label: action.payload.label,
        priority: action.payload.priority,
        completed: false
      });
    },
    toggleTaskCompleted: (state, action: PayloadAction<string>) => {
      const target = state.tasks.find((t) => t.id === action.payload);
      if (target) target.completed = !target.completed;
    },
    deleteTask: (state, action: PayloadAction<string>) => {
      state.tasks = state.tasks.filter((t) => t.id !== action.payload);
    }
  }
});

export const {
  toggleSidebar,
  setActiveNav,
  setDateRange,
  setNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  addTask,
  toggleTaskCompleted,
  deleteTask
} = dashboardSlice.actions;

export const toggleTask = toggleTaskCompleted;
export const dashboardReducer = dashboardSlice.reducer;
