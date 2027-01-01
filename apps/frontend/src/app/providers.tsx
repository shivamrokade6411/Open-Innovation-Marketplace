'use client';

import { ReactNode, useState, useEffect } from 'react';
import { Provider, useDispatch } from 'react-redux';
import { ThemeProvider, useTheme } from 'next-themes';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { store } from '../store';
import { fetchMeThunk } from '../store/authSlice';
import type { AppDispatch } from '../store';

function AuthInitializer({ children }: { children: ReactNode }): JSX.Element {
  const dispatch = useDispatch<AppDispatch>();

  useEffect(() => {
    void dispatch(fetchMeThunk());
  }, [dispatch]);

  return <>{children}</>;
}

function ThemedToaster(): JSX.Element {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <Toaster
      position="top-right"
      toastOptions={{
        duration: 4000,
        style: isDark
          ? {
              background: '#0f172a',
              color: '#f8fafc',
              border: '1px solid rgba(255,255,255,0.12)'
            }
          : {
              background: '#ffffff',
              color: '#0f172a',
              border: '1px solid rgba(15,23,42,0.12)'
            }
      }}
    />
  );
}

export function Providers({ children }: { children: ReactNode }): JSX.Element {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            refetchOnWindowFocus: false,
            retry: false
          }
        }
      })
  );

  return (
    <Provider store={store}>
      <AuthInitializer>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem={false}
            storageKey="oim-theme"
            disableTransitionOnChange
          >
            {children}
            <ThemedToaster />
          </ThemeProvider>
        </QueryClientProvider>
      </AuthInitializer>
    </Provider>
  );
}
