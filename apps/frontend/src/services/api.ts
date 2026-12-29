/*
 * Purpose: Shared Axios client for frontend services using HTTP-only cookie authentication
 * with queued silent refresh token rotation on 401 responses.
 */

import axios, { type AxiosRequestConfig } from 'axios';

export const api = axios.create({
  baseURL:
    typeof window === 'undefined'
      ? (process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:5000').replace(/\/+$/, '')
      : '',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' }
});

interface QueuedRequest {
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}

let isRefreshing = false;
let failedQueue: QueuedRequest[] = [];

function processQueue(error: unknown | null): void {
  for (const prom of failedQueue) {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve();
    }
  }
  failedQueue = [];
}

const SKIP_REFRESH_URLS = [
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/refresh-token',
  '/api/auth/logout',
  '/api/auth/forgot-password',
  '/api/auth/reset-password'
];

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as (AxiosRequestConfig & { _retry?: boolean }) | undefined;
    const status = error.response?.status;
    const url = originalRequest?.url ?? '';

    if (
      status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      typeof window === 'undefined' ||
      SKIP_REFRESH_URLS.some((prefix) => url.includes(prefix))
    ) {
      return Promise.reject(error);
    }

    if (isRefreshing) {
      return new Promise((resolve, reject) => {
        failedQueue.push({ resolve, reject });
      }).then(() => api(originalRequest));
    }

    originalRequest._retry = true;
    isRefreshing = true;

    try {
      await axios.post('/api/auth/refresh-token', {}, { withCredentials: true });
      processQueue(null);
      return api(originalRequest);
    } catch (refreshError) {
      processQueue(refreshError);
      return Promise.reject(refreshError);
    } finally {
      isRefreshing = false;
    }
  }
);
