import { useMemo } from 'react';
import axios, { AxiosInstance, AxiosError, AxiosRequestConfig } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { API_URL } from '../constants/env';

/**
 * Custom hook for API calls with automatic token management
 * 
 * Features:
 * - Automatic token injection from SecureStore
 * - Type-safe request/response handling
 * - Error handling
 * - Base URL configuration from environment variables
 * 
 * Usage:
 * ```tsx
 * const api = useApi();
 * 
 * // GET request
 * const data = await api.get<Event[]>('/api/events');
 * 
 * // POST request
 * const result = await api.post('/api/auth/login', { email, password });
 * 
 * // PUT request
 * const updated = await api.put('/api/events/123', { name: 'New Name' });
 * 
 * // DELETE request
 * await api.delete('/api/events/123');
 * ```
 */
export function useApi() {
  const client = useMemo(() => {
    // Validate API URL
    if (!API_URL) {
      throw new Error(
        '❌ EXPO_PUBLIC_API_URL is not configured.\n\n' +
        'Please create a .env file in apps/mobile/ with:\n' +
        'EXPO_PUBLIC_API_URL=http://your-ip:3000\n\n' +
        'See .env.example for reference.'
      );
    }

    const instance = axios.create({
      baseURL: API_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 30000, // 30 seconds
    });

    // Request interceptor: Add auth token
    instance.interceptors.request.use(
      async (config) => {
        try {
          const token = await SecureStore.getItemAsync('auth_token');
          if (token) {
            config.headers.Authorization = `Bearer ${token}`;
          }
        } catch (error) {
          console.warn('[useApi] Error getting token:', error);
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor: Handle errors
    instance.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        // Handle 401 Unauthorized
        if (error.response?.status === 401) {
          // Clear token on unauthorized
          try {
            await SecureStore.deleteItemAsync('auth_token');
          } catch {
            // Ignore errors clearing token
          }
        }

        // Log error in development
        if (__DEV__) {
          console.error('[useApi] Request failed:', {
            url: error.config?.url,
            method: error.config?.method,
            status: error.response?.status,
            message: error.message,
          });
        }

        return Promise.reject(error);
      }
    );

    return instance;
  }, []);

  /**
   * GET request
   */
  const get = async <T = any>(
    url: string,
    config?: AxiosRequestConfig
  ): Promise<T> => {
    const response = await client.get<T>(url, config);
    return response.data;
  };

  /**
   * POST request
   */
  const post = async <T = any>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<T> => {
    const response = await client.post<T>(url, data, config);
    return response.data;
  };

  /**
   * PUT request
   */
  const put = async <T = any>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<T> => {
    const response = await client.put<T>(url, data, config);
    return response.data;
  };

  /**
   * PATCH request
   */
  const patch = async <T = any>(
    url: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<T> => {
    const response = await client.patch<T>(url, data, config);
    return response.data;
  };

  /**
   * DELETE request
   */
  const delete = async <T = any>(
    url: string,
    config?: AxiosRequestConfig
  ): Promise<T> => {
    const response = await client.delete<T>(url, config);
    return response.data;
  };

  /**
   * Get the raw axios instance (for advanced use cases)
   */
  const raw = client;

  return {
    get,
    post,
    put,
    patch,
    delete,
    raw,
  };
}

/**
 * Helper function to get API URL (for use outside React components)
 */
export function getApiUrl(): string {
  return API_URL;
}

/**
 * Helper function to get auth token (for use outside React components)
 */
export async function getAuthToken(): Promise<string | null> {
  try {
    return await SecureStore.getItemAsync('auth_token');
  } catch {
    return null;
  }
}

/**
 * Helper function to set auth token (for use outside React components)
 */
export async function setAuthToken(token: string): Promise<void> {
  await SecureStore.setItemAsync('auth_token', token);
}

/**
 * Helper function to clear auth token (for use outside React components)
 */
export async function clearAuthToken(): Promise<void> {
  await SecureStore.deleteItemAsync('auth_token');
}

