'use client';

import { ReactNode, useState, useEffect } from 'react';
import { Provider, useDispatch } from 'react-redux';
import { ThemeProvider } from 'next-themes';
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
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 4000,
                style: {
                  background: '#0f172a',
                  color: '#f8fafc',
                  border: '1px solid #334155'
                }
              }}
            />
          </ThemeProvider>
        </QueryClientProvider>
      </AuthInitializer>
    </Provider>
  );
}
