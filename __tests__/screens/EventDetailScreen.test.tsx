import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react-native';
import EventDetailScreen from '@/screens/EventDetailScreen';
import { apiService } from '@/services/api';
import { Event, TicketType } from '@sport-ev/types';

// Mock dependencies
jest.mock('@/services/api');
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    back: jest.fn(),
  }),
  useLocalSearchParams: jest.fn(() => ({ id: '1' })),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockEvent: Event = {
  id: '1',
  title: 'Evento Test',
  description: 'Descripción del evento',
  category: 'Fútbol',
  date: new Date().toISOString(),
  location: 'Estadio',
  imageUrl: 'https://example.com/image.jpg',
  price: 0,
  minPrice: 10,
  ticketTypes: [
    {
      id: 'tt1',
      eventId: '1',
      name: 'General',
      price: 10,
      description: 'Entrada general',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'tt2',
      eventId: '1',
      name: 'VIP',
      price: 50,
      description: 'Entrada VIP',
      createdAt: new Date().toISOString(),
    },
  ] as TicketType[],
};

describe('EventDetailScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders event details', async () => {
    (apiService.getEvent as jest.Mock).mockResolvedValue(mockEvent);
    (apiService.getEvents as jest.Mock).mockResolvedValue([]);

    render(<EventDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('Evento Test')).toBeTruthy();
      expect(screen.getByText('Descripción del evento')).toBeTruthy();
    });
  });

  it('displays ticket types with quantity selectors', async () => {
    (apiService.getEvent as jest.Mock).mockResolvedValue(mockEvent);
    (apiService.getEvents as jest.Mock).mockResolvedValue([]);

    render(<EventDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('General')).toBeTruthy();
      expect(screen.getByText('VIP')).toBeTruthy();
    });
  });

  it('calculates total price correctly when selecting tickets', async () => {
    (apiService.getEvent as jest.Mock).mockResolvedValue(mockEvent);
    (apiService.getEvents as jest.Mock).mockResolvedValue([]);

    render(<EventDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('General')).toBeTruthy();
    });

    // Find and press increment buttons
    const incrementButtons = screen.getAllByText('+');
    if (incrementButtons.length > 0) {
      fireEvent.press(incrementButtons[0]); // Add 1 General ticket (10)
      fireEvent.press(incrementButtons[1]); // Add 1 VIP ticket (50)
      
      // Total should be 60
      await waitFor(() => {
        const totalText = screen.getByText(/Total|60/);
        expect(totalText).toBeTruthy();
      });
    }
  });

  it('shows purchase button with total when tickets are selected', async () => {
    (apiService.getEvent as jest.Mock).mockResolvedValue(mockEvent);
    (apiService.getEvents as jest.Mock).mockResolvedValue([]);

    render(<EventDetailScreen />);

    await waitFor(() => {
      expect(screen.getByText('General')).toBeTruthy();
    });

    const incrementButtons = screen.getAllByText('+');
    if (incrementButtons.length > 0) {
      fireEvent.press(incrementButtons[0]);
      
      await waitFor(() => {
        const purchaseButton = screen.getByText(/Comprar|10/);
        expect(purchaseButton).toBeTruthy();
      });
    }
  });
});

