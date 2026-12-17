import { useQueryClient } from '@tanstack/react-query';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';

import { api, getToken, setToken, setUnauthorizedHandler } from './api';
import type { ModuleKey, User } from './types';

type AuthState = {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: User | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<void>;
  can: (module: ModuleKey) => boolean;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthState['status']>('loading');
  const [user, setUser] = useState<User | null>(null);

  const reset = useCallback(() => {
    setUser(null);
    setStatus('signedOut');
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setUnauthorizedHandler(reset);
    return () => setUnauthorizedHandler(null);
  }, [reset]);

  // Au démarrage : si un jeton est enregistré, on recharge le profil.
  useEffect(() => {
    (async () => {
      const token = await getToken();
      if (!token) {
        setStatus('signedOut');
        return;
      }
      try {
        const response = await api.get<{ user: User }>('/me');
        setUser(response.user);
        setStatus('signedIn');
      } catch {
        // Sans réseau, on garde la session : le jeton reste valable.
        if (await getToken()) {
          setStatus('signedIn');
        } else {
          setStatus('signedOut');
        }
      }
    })();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const response = await api.post<{ token: string; user: User }>('/auth/login', {
      email: email.trim(),
      password,
      device_name: `PME360 ${Platform.OS}`,
    });
    await setToken(response.token);
    setUser(response.user);
    setStatus('signedIn');
  }, []);

  const signOut = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Le jeton est supprimé localement même si le serveur est injoignable.
    }
    await setToken(null);
    reset();
  }, [reset]);

  const refreshUser = useCallback(async () => {
    const response = await api.get<{ user: User }>('/me');
    setUser(response.user);
  }, []);

  const can = useCallback((module: ModuleKey) => user?.modules?.[module] ?? false, [user]);

  const value = useMemo(
    () => ({ status, user, signIn, signOut, refreshUser, can }),
    [status, user, signIn, signOut, refreshUser, can],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth doit être utilisé dans AuthProvider');
  }
  return context;
}
