/*
 * Purpose: Reusable Socket.io client hook with automatic reconnect,
 * silent token refresh on auth expiry, and optional public namespace support.
 */

'use client';

import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { api } from '../services/api';

function getBackendSocketOrigin(): string {
  if (typeof window === 'undefined') return 'http://localhost:5000';
  const configured = process.env.NEXT_PUBLIC_BACKEND_URL?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  return window.location.origin;
}

export function useSocket(
  namespace = '/notifications',
  enabled = true,
  requireAuth = true
): Socket | null {
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!enabled) {
      setSocket(null);
      return undefined;
    }

    let active = true;
    let instance: Socket | null = null;
    let refreshingToken = false;

    async function fetchToken(): Promise<string | null> {
      try {
        const res = await api.get('/api/auth/socket-token');
        return (res.data?.data?.token as string | undefined) ?? null;
      } catch {
        return null;
      }
    }

    async function connect(): Promise<void> {
      let token: string | null = null;
      if (requireAuth) {
        token = await fetchToken();
        if (!active || !token) return;
      }

      instance = io(`${getBackendSocketOrigin()}${namespace}`, {
        ...(token ? { auth: { token } } : {}),
        withCredentials: true,
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 10000
      });

      if (requireAuth) {
        instance.on('connect_error', async (err) => {
          if (!active || refreshingToken) return;
          const msg = String(err?.message ?? '');
          if (msg.toLowerCase().includes('unauthorized') || msg.toLowerCase().includes('expired')) {
            refreshingToken = true;
            try {
              const fresh = await fetchToken();
              if (fresh && instance && active) {
                instance.auth = { token: fresh };
                instance.connect();
              }
            } finally {
              refreshingToken = false;
            }
          }
        });
      }

      if (active) {
        setSocket(instance);
      }
    }

    void connect();

    return () => {
      active = false;
      instance?.disconnect();
      setSocket(null);
    };
  }, [namespace, enabled, requireAuth]);

  return socket;
}
