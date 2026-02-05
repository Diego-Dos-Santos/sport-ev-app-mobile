import { Tabs, useRouter, useSegments } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import { useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';

export default function TabsLayout() {
  const { isAuthenticated, loading, user } = useAuth();
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    // No redirigir automáticamente si estamos en tickets o favorites
    // Estas pantallas manejan su propio estado de autenticación
    const currentPath = segments.join('/');
    const isTicketsOrFavorites = currentPath.includes('tickets') || currentPath.includes('favorites');
    const isValidateScreen = currentPath.includes('validate');
    const isAuthScreen = currentPath.includes('(auth)');
    
    // No redirigir si estamos en pantallas de autenticación (login/register)
    if (!loading && !isAuthenticated && !isTicketsOrFavorites && !isValidateScreen && !isAuthScreen) {
      router.replace('/(auth)/login');
      return;
    }

    // NO redirigir automáticamente a STAFF al validador
    // El staff debe ir manualmente al perfil y hacer clic en "Lector QR"
  }, [isAuthenticated, loading, segments, user]);

  if (loading) {
    return null;
  }

  // Permitir que tickets y favorites se rendericen incluso si no está autenticado
  // Estas pantallas mostrarán su propio mensaje
  const currentPath = segments.join('/');
  const isTicketsOrFavorites = currentPath.includes('tickets') || currentPath.includes('favorites');
  
  if (!isAuthenticated && !isTicketsOrFavorites) {
    return null;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#ef4444',
        tabBarInactiveTintColor: '#9ca3af',
        tabBarStyle: {
          backgroundColor: '#000',
          borderTopColor: '#1f1f1f',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Eventos',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="calendar" size={size} color={color} />
          ),
        }}
        listeners={{
          tabPress: (e) => {
            // Cuando se hace clic en el tab "Eventos", navegar sin parámetros para volver a home
            // Esto limpia cualquier filtro de categoría activo
            router.push('/(tabs)');
          },
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: 'Categorías',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="grid" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Perfil',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="person" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="favorites"
        options={{
          href: null,
          title: 'Favoritos',
        }}
      />
      <Tabs.Screen
        name="tickets"
        options={{
          href: null,
          title: 'Mis Entradas',
        }}
      />
    </Tabs>
  );
}

