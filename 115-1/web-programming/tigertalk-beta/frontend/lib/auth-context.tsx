'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { apiGet, apiPost } from './api';
import type { User } from './types';

type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

type AuthContextValue = {
  user: User | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<void>;
  register: (
    email: string,
    password: string,
    displayName: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (displayName: string) => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  useEffect(() => {
    apiGet<{ user: User }>('/auth/me.php')
      .then((data) => {
        setUser(data.user);
        setStatus('authenticated');
      })
      .catch(() => {
        setUser(null);
        setStatus('unauthenticated');
      });
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiPost<{ user: User }>('/auth/login.php', {
      email,
      password,
    });
    setUser(data.user);
    setStatus('authenticated');
  }, []);

  const register = useCallback(
    async (email: string, password: string, displayName: string) => {
      const data = await apiPost<{ user: User }>('/auth/register.php', {
        email,
        password,
        displayName,
      });
      setUser(data.user);
      setStatus('authenticated');
    },
    [],
  );

  const logout = useCallback(async () => {
    await apiPost('/auth/logout.php');
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const updateProfile = useCallback(async (displayName: string) => {
    const data = await apiPost<{ user: User }>('/auth/update-profile.php', {
      displayName,
    });
    setUser(data.user);
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      await apiPost('/auth/change-password.php', {
        currentPassword,
        newPassword,
      });
    },
    [],
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        status,
        login,
        register,
        logout,
        updateProfile,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
