import React, { createContext, useState, useEffect } from 'react';
import { apiService } from '@/services/api';
import { User } from '@sport-ev/types';
import * as SecureStore from 'expo-secure-store';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  async function checkAuth() {
    try {
      const token = await SecureStore.getItemAsync('auth_token');
      if (token) {
        await refreshUser();
      }
    } catch (error) {
      console.error('Error checking auth:', error);
    } finally {
      setLoading(false);
    }
  }

  async function login(email: string, password: string) {
    const { user } = await apiService.login(email, password);
    setUser(user);
  }

  async function register(name: string, email: string, password: string) {
    const { user } = await apiService.register(name, email, password);
    setUser(user);
    // Refrescar el usuario inmediatamente después del registro para asegurar que tenemos el rol actualizado
    // (especialmente importante si el usuario se registró como staff pendiente)
    // Usar await para asegurar que se complete antes de continuar
    await refreshUser();
  }

  async function logout() {
    await apiService.clearAuth();
    setUser(null);
  }

  async function refreshUser() {
    try {
      const userData = await apiService.getMe();
      setUser(userData.user);
    } catch (error) {
      console.error('Error refreshing user:', error);
      await logout();
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: !!user,
        login,
        register,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
