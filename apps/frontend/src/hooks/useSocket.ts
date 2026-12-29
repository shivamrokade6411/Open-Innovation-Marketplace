/*
 * Purpose: Reusable authenticated Socket.io client hook.
 * Connects to the backend origin with an in-memory socket token issued via HTTP-only cookie auth.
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

export function useSocket(namespace = '/notifications', enabled = true): Socket | null {
  const [socket, setSocket] = useState<Socket | null>(null);

  useEffect(() => {
    if (!enabled) {
      setSocket(null);
      return undefined;
    }

    let active = true;
    let instance: Socket | null = null;

    async function connect(): Promise<void> {
      try {
        const res = await api.get('/api/auth/socket-token');
        const token = res.data?.data?.token as string | undefined;
        if (!active || !token) return;

        instance = io(`${getBackendSocketOrigin()}${namespace}`, {
          auth: { token },
          withCredentials: true,
          transports: ['websocket', 'polling']
        });

        if (active) {
          setSocket(instance);
        }
      } catch {
        // Unauthenticated or backend unreachable
        if (active) setSocket(null);
      }
    }

    void connect();

    return () => {
      active = false;
      instance?.disconnect();
      setSocket(null);
    };
  }, [namespace, enabled]);

  return socket;
}
