export type UserRole = 'ADMIN' | 'ORGANIZER' | 'STAFF' | 'USER';

export interface User {
  id: string;
  name: string;
  email: string;
  image?: string;
  role: UserRole;
  createdAt: string;
}

export interface TicketType {
  id: string;
  eventId: string;
  name: string;
  price: number;
  description?: string;
  createdAt: string;
}

export interface Event {
  id: string;
  name: string;
  date: string;
  location: string;
  price: number;
  imageUrl?: string;
  bannerImage?: string;
  category: string;
  description?: string;
  featured?: boolean;
  featuredUntil?: string;
  ticketTypes?: TicketType[];
  createdAt: string;
}

export interface Ticket {
  id: string;
  userId: string;
  eventId: string;
  ticketTypeId?: string;
  quantity: number;
  totalPrice: number;
  qrCode: string;
  isValid: boolean;
  createdAt: string;
  event?: Event;
  ticketType?: TicketType;
}

export interface AuthResponse {
  token: string;
  user: User;
}

