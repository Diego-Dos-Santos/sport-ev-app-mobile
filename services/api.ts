import axios, { AxiosInstance, AxiosError } from 'axios';
import * as SecureStore from 'expo-secure-store';
import { API_ENDPOINTS } from '@sport-ev/lib';
import { API_URL } from '../constants/env';

class ApiService {
  private client: AxiosInstance;

  constructor() {
    // Validate API URL
    if (!API_URL) {
      throw new Error(
        '❌ EXPO_PUBLIC_API_URL is not configured.\n\n' +
        'Please create a .env file in apps/mobile/ with:\n' +
        'EXPO_PUBLIC_API_URL=http://your-ip:3000\n\n' +
        'See .env.example for reference.'
      );
    }

    this.client = axios.create({
      baseURL: API_URL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 30000, // 30 segundos - suficiente para que Neon "despierte"
    });

    // Interceptor para agregar token a las peticiones
    this.client.interceptors.request.use(
      async (config) => {
        const token = await this.getToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Interceptor para manejar errores
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        // Mejorar mensajes de error para debugging
        if (__DEV__) {
          if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
            console.error('[ApiService] ⏱️  Timeout Error:', {
              url: error.config?.url,
              method: error.config?.method,
              message: 'La petición tardó más de 30 segundos. La base de datos puede estar inactiva.',
              suggestion: 'Ejecuta: npm run keep-db-alive para mantener la DB activa',
            });
          } else if (error.code === 'ECONNREFUSED' || error.message.includes('Network')) {
            console.error('[ApiService] 🌐 Network Error:', {
              url: error.config?.url,
              baseURL: error.config?.baseURL,
              message: 'No se pudo conectar al servidor',
              suggestion: `Verifica que el servidor API esté corriendo en ${API_URL}`,
            });
          } else if (error.response) {
            console.error('[ApiService] ❌ HTTP Error:', {
              status: error.response.status,
              statusText: error.response.statusText,
              url: error.config?.url,
              data: error.response.data,
            });
          } else {
            console.error('[ApiService] ❌ Unknown Error:', {
              message: error.message,
              code: error.code,
              url: error.config?.url,
            });
          }
        }
        
        // No limpiar el token automáticamente - dejar que cada pantalla maneje el error
        return Promise.reject(error);
      }
    );
  }

  async getToken(): Promise<string | null> {
    try {
      return await SecureStore.getItemAsync('auth_token');
    } catch {
      return null;
    }
  }

  async setToken(token: string): Promise<void> {
    await SecureStore.setItemAsync('auth_token', token);
  }

  async clearAuth(): Promise<void> {
    await SecureStore.deleteItemAsync('auth_token');
  }

  // Auth endpoints
  async login(email: string, password: string) {
    try {
      console.log('[ApiService] 🔐 Login request to:', `${this.client.defaults.baseURL}${API_ENDPOINTS.AUTH.LOGIN}`);
      const startTime = Date.now();
      const response = await this.client.post(API_ENDPOINTS.AUTH.LOGIN, {
        email,
        password,
      });
      const duration = Date.now() - startTime;
      console.log(`[ApiService] ✅ Login success (${duration}ms) - Status:`, response.status);
      const { token, user } = response.data;
      await this.setToken(token);
      return { token, user };
    } catch (error: any) {
      const duration = Date.now() - (error?.config?.metadata?.startTime || Date.now());
      console.error(`[ApiService] ❌ Login failed (${duration}ms):`, {
        message: error?.message,
        code: error?.code,
        status: error?.response?.status,
        statusText: error?.response?.statusText,
      });
      
      // Proporcionar mensaje más amigable
      if (error.code === 'ECONNABORTED') {
        throw new Error('La petición tardó demasiado. Verifica tu conexión o que el servidor esté activo.');
      } else if (error.code === 'ECONNREFUSED') {
        throw new Error(`No se pudo conectar al servidor en ${API_URL}. Verifica que el servidor esté corriendo.`);
      } else if (error.response?.status === 401) {
        throw new Error('Email o contraseña incorrectos');
      } else if (error.response?.status >= 500) {
        throw new Error('Error del servidor. Por favor, intenta más tarde.');
      }
      
      throw error;
    }
  }

  async register(name: string, email: string, password: string) {
    try {
      console.log('[ApiService] 📝 Register request to:', `${this.client.defaults.baseURL}${API_ENDPOINTS.AUTH.REGISTER}`);
      const startTime = Date.now();
      const response = await this.client.post(API_ENDPOINTS.AUTH.REGISTER, {
        name,
        email,
        password,
      });
      const duration = Date.now() - startTime;
      console.log(`[ApiService] ✅ Register success (${duration}ms) - Status:`, response.status);
      const { token, user } = response.data;
      await this.setToken(token);
      return { token, user };
    } catch (error: any) {
      const duration = Date.now() - (error?.config?.metadata?.startTime || Date.now());
      console.error(`[ApiService] ❌ Register failed (${duration}ms):`, {
        message: error?.message,
        code: error?.code,
        status: error?.response?.status,
        statusText: error?.response?.statusText,
        data: error?.response?.data,
      });
      
      // Proporcionar mensaje más amigable
      if (error.code === 'ECONNABORTED') {
        throw new Error('La petición tardó demasiado. La base de datos puede estar inactiva. Intenta de nuevo en unos segundos.');
      } else if (error.code === 'ECONNREFUSED') {
        throw new Error(`No se pudo conectar al servidor en ${API_URL}. Verifica que el servidor esté corriendo.`);
      } else if (error.response?.status === 409) {
        throw new Error('Este email ya está registrado');
      } else if (error.response?.status === 400) {
        const errorMsg = error.response?.data?.error || 'Datos inválidos';
        throw new Error(errorMsg);
      } else if (error.response?.status >= 500) {
        throw new Error('Error del servidor. Por favor, intenta más tarde.');
      }
      
      throw error;
    }
  }

  async getMe() {
    const response = await this.client.get(API_ENDPOINTS.AUTH.ME);
    return response.data;
  }

  async updateProfile(name: string) {
    const response = await this.client.put(API_ENDPOINTS.AUTH.PROFILE, {
      name,
    });
    return response.data;
  }

  async changePassword(currentPassword: string, newPassword: string, confirmPassword: string) {
    const response = await this.client.put(API_ENDPOINTS.AUTH.CHANGE_PASSWORD, {
      currentPassword,
      newPassword,
      confirmPassword,
    });
    return response.data;
  }

  async deleteAccount() {
    const response = await this.client.delete(API_ENDPOINTS.AUTH.DELETE_ACCOUNT);
    return response.data;
  }

  // Events endpoints
  async getEvents() {
    const response = await this.client.get(API_ENDPOINTS.EVENTS.LIST);
    return {
      events: response.data.events || [],
      featuredEvents: response.data.featuredEvents || [],
    };
  }

  async getEvent(id: string) {
    const response = await this.client.get(API_ENDPOINTS.EVENTS.DETAIL(id));
    return response.data.event;
  }

  // Sponsors
  async getSponsorBanners() {
    const response = await this.client.get(API_ENDPOINTS.SPONSORS.LIST);
    return response.data.banners || [];
  }

  // Tickets endpoints
  async purchaseTicket(eventId: string, items: Array<{ ticketTypeId: string; quantity: number }>) {
    const response = await this.client.post(API_ENDPOINTS.TICKETS.PURCHASE, {
      eventId,
      items,
    });
    return response.data;
  }

  async checkout(eventId: string, ticketTypeId?: string, quantity: number = 1, items?: Array<{ ticketTypeId: string; quantity: number }>) {
    const payload: any = { eventId };
    
    if (items && items.length > 0) {
      payload.items = items;
    } else if (ticketTypeId) {
      payload.ticketTypeId = ticketTypeId;
      payload.quantity = quantity;
    }
    
    const response = await this.client.post(API_ENDPOINTS.TICKETS.CHECKOUT, payload);
    return response.data;
  }

  async getTickets() {
    const response = await this.client.get(API_ENDPOINTS.TICKETS.LIST);
    return response.data.tickets;
  }

  async validateTicket(qrCode: string) {
    const response = await this.client.post(API_ENDPOINTS.TICKETS.VALIDATE, {
      qrCode,
    });
    return response.data;
  }

  async deleteTicket(ticketId: string) {
    const response = await this.client.delete(API_ENDPOINTS.TICKETS.DELETE(ticketId));
    return response.data;
  }

  // Staff endpoints
  async getStaffEvent() {
    const response = await this.client.get(API_ENDPOINTS.STAFF.EVENT);
    return response.data;
  }
}

export const apiService = new ApiService();
