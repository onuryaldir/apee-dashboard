'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { auth as authApi, organization, User } from './api';

interface AuthContextType {
  user: User | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    const savedToken = localStorage.getItem('token');

    if (!savedUser || !savedToken) {
      setIsLoading(false);
      return;
    }

    let parsedUser: User;
    try {
      parsedUser = JSON.parse(savedUser);
    } catch {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      setIsLoading(false);
      return;
    }

    // Check if token is expired by decoding JWT payload
    try {
      const payload = JSON.parse(atob(savedToken.split('.')[1]));
      if (payload.exp && payload.exp * 1000 < Date.now()) {
        localStorage.removeItem('user');
        localStorage.removeItem('token');
        setIsLoading(false);
        return;
      }
    } catch {
      // Can't decode token, clear it
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      setIsLoading(false);
      return;
    }

    // Token looks valid, trust it and set user immediately
    setUser(parsedUser);
    setIsLoading(false);

    // Verify in background — only clear on definitive 401
    organization.get().catch((err) => {
      if (err && err.status === 401) {
        setUser(null);
        localStorage.removeItem('user');
        localStorage.removeItem('token');
      }
    });
  }, []);

  const login = async (email: string, password: string) => {
    const response = await authApi.login(email, password);
    setUser(response.user);
    localStorage.setItem('user', JSON.stringify(response.user));
    localStorage.setItem('token', response.token);
    router.push('/dashboard');
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } catch {
      // Logout API call failed, clear local state anyway
    }
    setUser(null);
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    router.push('/login');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export function useRequireAuth() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !user) {
      router.push('/login');
    }
  }, [user, isLoading, router]);

  return { user, isLoading };
}
