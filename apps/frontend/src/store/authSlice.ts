/*
 * Purpose: Authentication Redux slice and async thunks.
 * Author: Copilot
 * Date: 2026-06-28
 */

import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { IUser, IAuthTokens, UserRole } from '@oim/shared';

type AuthState = {
  user: IUser | null;
  accessToken: string | null;
  refreshToken: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
};

const getInitialState = (): AuthState => {
  if (typeof window === 'undefined') {
    return {
      user: null,
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      isLoading: false,
      error: null
    };
  }
  const token = localStorage.getItem('accessToken');
  const refreshToken = localStorage.getItem('refreshToken');
  let user: IUser | null = null;
  try {
    const rawUser = localStorage.getItem('authUser');
    if (rawUser) user = JSON.parse(rawUser);
  } catch {
    // Ignore invalid JSON
  }
  return {
    user,
    accessToken: token,
    refreshToken,
    isAuthenticated: Boolean(token),
    isLoading: false,
    error: null
  };
};

const initialState: AuthState = getInitialState();

type AuthResponse = {
  tokens: IAuthTokens;
  user: IUser;
};

type Credentials = {
  email: string;
  password: string;
};

async function postJson<T>(url: string, body: Record<string, unknown>): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  const response = await fetch(url, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify(body)
  });
  const data = await response.json() as T;
  if (!response.ok) {
    throw new Error((data as { message?: string }).message ?? 'Request failed');
  }
  return data;
}

async function getJson<T>(url: string): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('accessToken');
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  const response = await fetch(url, {
    method: 'GET',
    headers,
    credentials: 'include'
  });
  const data = await response.json() as T;
  if (!response.ok) {
    throw new Error((data as { message?: string }).message ?? 'Request failed');
  }
  return data;
}

export const loginThunk = createAsyncThunk<AuthResponse, Credentials>('auth/login', async (credentials) => {
  const response = await postJson<{ data: AuthResponse }>('/api/auth/login', credentials);
  return response.data;
});

export const registerThunk = createAsyncThunk<AuthResponse, Record<string, unknown>>('auth/register', async (payload) => {
  const response = await postJson<{ data: AuthResponse }>('/api/auth/register', payload);
  return response.data;
});

export const logoutThunk = createAsyncThunk<void, string>('auth/logout', async (refreshToken) => {
  await postJson('/api/auth/logout', { refreshToken });
});

export const refreshTokenThunk = createAsyncThunk<AuthResponse, string>('auth/refreshToken', async (refreshToken) => {
  const response = await postJson<{ data: AuthResponse }>('/api/auth/refresh-token', { refreshToken });
  return response.data;
});

export const fetchMeThunk = createAsyncThunk<IUser, void>('auth/fetchMe', async () => {
  const response = await getJson<{ data: IUser }>('/api/auth/me');
  return response.data;
});

export const updateProfileThunk = createAsyncThunk<IUser, Partial<IUser>>('auth/updateProfile', async (payload) => {
  const response = await fetch('/api/auth/profile', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload)
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error((data as { message?: string }).message ?? 'Update failed');
  }
  return (data as { data: IUser }).data;
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action: PayloadAction<AuthResponse>) {
      state.user = action.payload.user;
      state.accessToken = action.payload.tokens.accessToken;
      state.refreshToken = action.payload.tokens.refreshToken;
      state.isAuthenticated = true;
      state.error = null;
      if (typeof window !== 'undefined') {
        localStorage.setItem('accessToken', action.payload.tokens.accessToken);
        localStorage.setItem('refreshToken', action.payload.tokens.refreshToken);
        localStorage.setItem('authUser', JSON.stringify(action.payload.user));
      }
    },
    clearAuth(state) {
      state.user = null;
      state.accessToken = null;
      state.refreshToken = null;
      state.isAuthenticated = false;
      state.error = null;
      if (typeof window !== 'undefined') {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('authUser');
      }
    },
    updateUser(state, action: PayloadAction<Partial<IUser>>) {
      state.user = state.user ? { ...state.user, ...action.payload } : state.user;
      if (typeof window !== 'undefined' && state.user) {
        localStorage.setItem('authUser', JSON.stringify(state.user));
      }
    }
  },
  extraReducers(builder) {
    builder
      .addCase(loginThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(loginThunk.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.accessToken = action.payload.tokens.accessToken;
        state.refreshToken = action.payload.tokens.refreshToken;
        state.isAuthenticated = true;
        if (typeof window !== 'undefined') {
          localStorage.setItem('accessToken', action.payload.tokens.accessToken);
          localStorage.setItem('refreshToken', action.payload.tokens.refreshToken);
          localStorage.setItem('authUser', JSON.stringify(action.payload.user));
        }
      })
      .addCase(loginThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message ?? 'Login failed';
      })
      .addCase(registerThunk.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.accessToken = action.payload.tokens.accessToken;
        state.refreshToken = action.payload.tokens.refreshToken;
        state.isAuthenticated = true;
        if (typeof window !== 'undefined') {
          localStorage.setItem('accessToken', action.payload.tokens.accessToken);
          localStorage.setItem('refreshToken', action.payload.tokens.refreshToken);
          localStorage.setItem('authUser', JSON.stringify(action.payload.user));
        }
      })
      .addCase(refreshTokenThunk.fulfilled, (state, action) => {
        state.accessToken = action.payload.tokens.accessToken;
        state.refreshToken = action.payload.tokens.refreshToken;
        if (typeof window !== 'undefined') {
          localStorage.setItem('accessToken', action.payload.tokens.accessToken);
          localStorage.setItem('refreshToken', action.payload.tokens.refreshToken);
        }
      })
      .addCase(logoutThunk.fulfilled, (state) => {
        state.user = null;
        state.accessToken = null;
        state.refreshToken = null;
        state.isAuthenticated = false;
        if (typeof window !== 'undefined') {
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('authUser');
        }
      })
      .addCase(fetchMeThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchMeThunk.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(fetchMeThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.user = null;
        state.isAuthenticated = false;
      })
      .addCase(updateProfileThunk.fulfilled, (state, action) => {
        state.user = action.payload;
      });
  }
});

export const { setCredentials, clearAuth, updateUser } = authSlice.actions;
export const authReducer = authSlice.reducer;
export const selectCurrentUser = (state: { auth: AuthState }): IUser | null => state.auth.user;
export const selectIsAuthenticated = (state: { auth: AuthState }): boolean => state.auth.isAuthenticated;
export const selectUserRole = (state: { auth: AuthState }): UserRole | null => state.auth.user?.role ?? null;
