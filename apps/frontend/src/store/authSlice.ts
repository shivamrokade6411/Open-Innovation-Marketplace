/*
 * Purpose: Authentication Redux slice using HTTP-only cookie sessions (no tokens in localStorage).
 */

import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { IUser, UserRole } from '@oim/shared';

export interface IAuthUser extends Partial<Omit<IUser, '_id' | 'passwordHash' | 'refreshTokens' | 'verificationToken'>> {
  id: string;
  _id?: string;
  name: string;
  email: string;
  role: UserRole;
  avatar?: string;
  bio?: string;
  college?: string;
  degree?: string;
  branch?: string;
  graduationYear?: number;
  profileCompletion?: number;
  skills?: string[];
  github?: string;
  linkedin?: string;
  portfolioUrl?: string;
  location?: string;
  companyName?: string;
  companyId?: string;
  companySlug?: string;
  industry?: string;
  website?: string;
  companySize?: string;
  verificationStatus?: string;
  innovationScore?: number;
  totalWins?: number;
  isVerified?: boolean;
  isActive?: boolean;
}

type AuthState = {
  user: IAuthUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  initialized: boolean;
  error: string | null;
};

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isLoading: false,
  initialized: false,
  error: null
};

type AuthResponse = {
  user: IAuthUser;
  emailVerificationRequired?: boolean;
};

type Credentials = {
  email: string;
  password: string;
  rememberMe?: boolean;
};

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {})
    }
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error((data as { message?: string }).message ?? 'Request failed');
  }
  return data as T;
}

function normalizeUser(raw: any): IAuthUser {
  const id = String(raw?.id ?? raw?._id ?? '');
  return { ...raw, id, _id: id };
}

export const loginThunk = createAsyncThunk<AuthResponse, Credentials>('auth/login', async (credentials) => {
  const response = await requestJson<{ data: AuthResponse }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials)
  });
  return { ...response.data, user: normalizeUser(response.data.user) };
});

export const registerThunk = createAsyncThunk<AuthResponse, Record<string, unknown>>('auth/register', async (payload) => {
  const response = await requestJson<{ data: AuthResponse }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload)
  });
  return { ...response.data, user: normalizeUser(response.data.user) };
});

export const logoutThunk = createAsyncThunk<void, void>('auth/logout', async () => {
  await requestJson('/api/auth/logout', { method: 'POST', body: JSON.stringify({}) }).catch(() => undefined);
});

export const fetchMeThunk = createAsyncThunk<IAuthUser, void>('auth/fetchMe', async () => {
  try {
    const response = await requestJson<{ data: IAuthUser }>('/api/auth/me', { method: 'GET' });
    return normalizeUser(response.data);
  } catch {
    // Attempt silent cookie refresh once
    await requestJson('/api/auth/refresh-token', { method: 'POST', body: JSON.stringify({}) });
    const retry = await requestJson<{ data: IAuthUser }>('/api/auth/me', { method: 'GET' });
    return normalizeUser(retry.data);
  }
});

export const updateProfileThunk = createAsyncThunk<IAuthUser, Partial<IAuthUser>>('auth/updateProfile', async (payload) => {
  const response = await requestJson<{ data: IAuthUser }>('/api/auth/profile', {
    method: 'PUT',
    body: JSON.stringify(payload)
  });
  return normalizeUser(response.data);
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials(state, action: PayloadAction<AuthResponse>) {
      state.user = normalizeUser(action.payload.user);
      state.isAuthenticated = true;
      state.initialized = true;
      state.error = null;
    },
    clearAuth(state) {
      state.user = null;
      state.isAuthenticated = false;
      state.initialized = true;
      state.error = null;
    },
    updateUser(state, action: PayloadAction<Partial<IAuthUser>>) {
      state.user = state.user ? { ...state.user, ...action.payload } : state.user;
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
        state.initialized = true;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.error = null;
      })
      .addCase(loginThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message ?? 'Login failed';
      })
      .addCase(registerThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(registerThunk.fulfilled, (state, action) => {
        state.isLoading = false;
        state.initialized = true;
        state.user = action.payload.user;
        state.isAuthenticated = true;
        state.error = null;
      })
      .addCase(registerThunk.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.error.message ?? 'Registration failed';
      })
      .addCase(logoutThunk.fulfilled, (state) => {
        state.user = null;
        state.isAuthenticated = false;
        state.error = null;
      })
      .addCase(fetchMeThunk.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(fetchMeThunk.fulfilled, (state, action) => {
        state.isLoading = false;
        state.initialized = true;
        state.user = action.payload;
        state.isAuthenticated = true;
      })
      .addCase(fetchMeThunk.rejected, (state) => {
        state.isLoading = false;
        state.initialized = true;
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
export const selectCurrentUser = (state: { auth: AuthState }): IAuthUser | null => state.auth.user;
export const selectIsAuthenticated = (state: { auth: AuthState }): boolean => state.auth.isAuthenticated;
export const selectUserRole = (state: { auth: AuthState }): UserRole | null => state.auth.user?.role ?? null;
