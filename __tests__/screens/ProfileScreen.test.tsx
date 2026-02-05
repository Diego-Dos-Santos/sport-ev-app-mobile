import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react-native';
import ProfileScreen from '@/screens/ProfileScreen';
import { useAuth } from '@/hooks/useAuth';

// Mock dependencies
jest.mock('@/hooks/useAuth');
jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
  }),
}));

const mockUser = {
  id: '1',
  name: 'Test User',
  email: 'test@example.com',
  role: 'USER',
  image: null,
};

describe('ProfileScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders user information', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: mockUser,
      logout: jest.fn(),
    });

    render(<ProfileScreen />);

    expect(screen.getByText('Test User')).toBeTruthy();
    expect(screen.getByText('test@example.com')).toBeTruthy();
  });

  it('navigates to tickets screen when "Mis Entradas" is pressed', () => {
    const mockRouter = {
      push: jest.fn(),
      replace: jest.fn(),
    };
    
    const { useRouter } = require('expo-router');
    useRouter.mockReturnValue(mockRouter);

    (useAuth as jest.Mock).mockReturnValue({
      user: mockUser,
      logout: jest.fn(),
    });

    render(<ProfileScreen />);

    const misEntradasButton = screen.getByText('Mis Entradas');
    fireEvent.press(misEntradasButton);

    expect(mockRouter.push).toHaveBeenCalledWith('/(tabs)/tickets');
  });

  it('navigates to favorites screen when "Favoritos" is pressed', () => {
    const mockRouter = {
      push: jest.fn(),
      replace: jest.fn(),
    };
    
    const { useRouter } = require('expo-router');
    useRouter.mockReturnValue(mockRouter);

    (useAuth as jest.Mock).mockReturnValue({
      user: mockUser,
      logout: jest.fn(),
    });

    render(<ProfileScreen />);

    const favoritosButton = screen.getByText('Favoritos');
    fireEvent.press(favoritosButton);

    expect(mockRouter.push).toHaveBeenCalledWith('/(tabs)/favorites');
  });

  it('displays correct role badge for USER', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { ...mockUser, role: 'USER' },
      logout: jest.fn(),
    });

    render(<ProfileScreen />);

    expect(screen.getByText('Usuario')).toBeTruthy();
  });

  it('displays correct role badge for ADMIN', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { ...mockUser, role: 'ADMIN' },
      logout: jest.fn(),
    });

    render(<ProfileScreen />);

    expect(screen.getByText('Administrador')).toBeTruthy();
  });

  it('displays correct role badge for ORGANIZER', () => {
    (useAuth as jest.Mock).mockReturnValue({
      user: { ...mockUser, role: 'ORGANIZER' },
      logout: jest.fn(),
    });

    render(<ProfileScreen />);

    expect(screen.getByText('Organizador')).toBeTruthy();
  });
});

