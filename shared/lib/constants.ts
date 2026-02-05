// Shared constants

// Para uso en web-admin, usar variable de entorno directamente
// Para uso en mobile (Expo), usar EXPO_PUBLIC_API_URL
export const API_BASE_URL = typeof process !== 'undefined' && process.env
  ? (process.env.EXPO_PUBLIC_API_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000')
  : 'http://localhost:3000';

export const API_ENDPOINTS = {
  AUTH: {
    LOGIN: '/api/auth/login',
    REGISTER: '/api/auth/register',
    ME: '/api/auth/me',
    PROFILE: '/api/auth/profile',
    CHANGE_PASSWORD: '/api/auth/change-password',
    DELETE_ACCOUNT: '/api/auth/account',
  },
  EVENTS: {
    LIST: '/api/events',
    DETAIL: (id: string) => `/api/events/${id}`,
  },
  SPONSORS: {
    LIST: '/api/sponsors',
  },
  TICKETS: {
    PURCHASE: '/api/tickets/purchase',
    CHECKOUT: '/api/checkout',
    LIST: '/api/tickets',
    VALIDATE: '/api/tickets/validate',
    DELETE: (id: string) => `/api/tickets/${id}`,
  },
  STAFF: {
    EVENT: '/api/staff/event',
  },
};

