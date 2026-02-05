import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react-native';
import CategoriesScreen from '@/app/(tabs)/categories';
import { apiService } from '@/services/api';
import { Event } from '@sport-ev/types';

// Mock dependencies
jest.mock('@/services/api');
jest.mock('expo-router', () => ({
  useRouter: () => ({
    replace: jest.fn(),
    push: jest.fn(),
  }),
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
  {
    id: '3',
    title: 'Otro Fútbol',
    category: 'Fútbol',
    date: new Date().toISOString(),
    location: 'Estadio 2',
    imageUrl: 'https://example.com/image3.jpg',
    price: 0,
    minPrice: 20,
    ticketTypes: [],
  },
];

describe('CategoriesScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders categories list from events', async () => {
    (apiService.getEvents as jest.Mock).mockResolvedValue(mockEvents);

    render(<CategoriesScreen />);

    await waitFor(() => {
      expect(screen.getByText('Categorías')).toBeTruthy();
      expect(screen.getByText('Fútbol')).toBeTruthy();
      expect(screen.getByText('Baloncesto')).toBeTruthy();
    });
  });

  it('navigates to events screen with category param when category is pressed', async () => {
    const mockRouter = {
      replace: jest.fn(),
      push: jest.fn(),
    };
    
    const { useRouter } = require('expo-router');
    useRouter.mockReturnValue(mockRouter);

    (apiService.getEvents as jest.Mock).mockResolvedValue(mockEvents);

    render(<CategoriesScreen />);

    await waitFor(() => {
      expect(screen.getByText('Fútbol')).toBeTruthy();
    });

    const futbolCategory = screen.getByText('Fútbol');
    fireEvent.press(futbolCategory);

    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: '/(tabs)/',
      params: { category: 'Fútbol' },
    });
  });

  it('shows loading indicator initially', () => {
    (apiService.getEvents as jest.Mock).mockImplementation(
      () => new Promise(() => {}) // Never resolves
    );

    render(<CategoriesScreen />);
    expect(screen.UNSAFE_getByType('ActivityIndicator')).toBeTruthy();
  });

  it('shows empty state when no categories exist', async () => {
    (apiService.getEvents as jest.Mock).mockResolvedValue([]);

    render(<CategoriesScreen />);

    await waitFor(() => {
      expect(screen.getByText('No hay categorías')).toBeTruthy();
    });
  });
});

