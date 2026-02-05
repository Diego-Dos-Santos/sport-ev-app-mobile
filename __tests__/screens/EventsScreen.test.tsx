import React from 'react';
import { render, screen, waitFor } from '@testing-library/react-native';
import EventsScreen from '@/screens/EventsScreen';
import { apiService } from '@/services/api';
import { Event } from '@sport-ev/types';

// Mock dependencies
jest.mock('@/services/api');
jest.mock('@/contexts/FavoritesContext', () => ({
  useFavorites: () => ({
    favoriteIds: [],
    toggleFavorite: jest.fn(),
    isFavorite: jest.fn(() => false),
  }),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
  }),
  useLocalSearchParams: jest.fn(() => ({})),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockEvents: Event[] = [
  {
    id: '1',
    title: 'Evento Fútbol',
    category: 'Fútbol',
    date: new Date().toISOString(),
    location: 'Estadio',
    imageUrl: 'https://example.com/image.jpg',
    price: 0,
    minPrice: 10,
    ticketTypes: [],
  },
  {
    id: '2',
    title: 'Evento Baloncesto',
    category: 'Baloncesto',
    date: new Date().toISOString(),
    location: 'Pabellón',
    imageUrl: 'https://example.com/image2.jpg',
    price: 0,
    minPrice: 15,
    ticketTypes: [],
  },
];

describe('EventsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders events list', async () => {
    (apiService.getEvents as jest.Mock).mockResolvedValue(mockEvents);

    render(<EventsScreen />);

    await waitFor(() => {
      expect(screen.getByText('Evento Fútbol')).toBeTruthy();
      expect(screen.getByText('Evento Baloncesto')).toBeTruthy();
    });
  });

  it('filters events by category when category param is provided', async () => {
    const { useLocalSearchParams } = require('expo-router');
    useLocalSearchParams.mockReturnValue({ category: 'Fútbol' });

    (apiService.getEvents as jest.Mock).mockResolvedValue(mockEvents);

    render(<EventsScreen />);

    await waitFor(() => {
      expect(screen.getByText('Evento Fútbol')).toBeTruthy();
      expect(screen.queryByText('Evento Baloncesto')).toBeNull();
    });
  });

  it('shows loading indicator initially', () => {
    (apiService.getEvents as jest.Mock).mockImplementation(
      () => new Promise(() => {}) // Never resolves
    );

    render(<EventsScreen />);
    expect(screen.getByTestId('loading-indicator') || screen.UNSAFE_getByType('ActivityIndicator')).toBeTruthy();
  });
});

