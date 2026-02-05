import { useEffect, useState } from 'react';
import { Stack, useRouter, useSegments } from 'expo-router';
import { View, Image as RNImage, StyleSheet } from 'react-native';
import * as Linking from 'expo-linking';
import { AuthProvider } from '../contexts/AuthContext';
import { FavoritesProvider } from '../contexts/FavoritesContext';
import * as SplashScreen from 'expo-splash-screen';

// Mantener el splash visible hasta que esté listo
SplashScreen.preventAutoHideAsync();

function NavigationHandler() {
  const router = useRouter();
  const segments = useSegments();

  useEffect(() => {
    // Listener para deep links de Stripe
    const subscription = Linking.addEventListener('url', ({ url }) => {
      console.log('[NavigationHandler] 🔗 Deep link received:', url);
      const { hostname, queryParams, scheme, path } = Linking.parse(url);
      
      console.log('[NavigationHandler] Parsed:', { hostname, queryParams, scheme, path });
      
      // Manejar diferentes formatos de deep links
      if (hostname === 'success' || url.includes('success') || path?.includes('success')) {
        // Redirigir a la pantalla de éxito con el session_id
        const sessionId = queryParams?.session_id || queryParams?.sessionId || queryParams?.CHECKOUT_SESSION_ID;
        console.log('[NavigationHandler] ✅ Redirecting to success with session_id:', sessionId);
        if (sessionId) {
          router.replace({
            pathname: '/success',
            params: { session_id: sessionId as string },
          });
        } else {
          console.log('[NavigationHandler] ⚠️ No session_id found, redirecting to success anyway');
          router.replace('/success');
        }
      } else if (hostname === 'cancel' || url.includes('cancel') || path?.includes('cancel')) {
        // Redirigir a la pantalla de cancelación
        console.log('[NavigationHandler] ❌ Redirecting to cancel');
        router.replace('/cancel');
      } else {
        console.log('[NavigationHandler] ⚠️ Unknown deep link format:', url);
      }
    });

    // Manejar deep link inicial si la app se abre desde un link
    Linking.getInitialURL().then((url) => {
      if (url) {
        const { hostname, queryParams } = Linking.parse(url);
        if (hostname === 'success' || url.includes('success')) {
          const sessionId = queryParams?.session_id || queryParams?.sessionId;
          router.replace({
            pathname: '/success',
            params: { session_id: sessionId as string },
          });
        } else if (hostname === 'cancel' || url.includes('cancel')) {
          router.replace('/cancel');
        }
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  return null;
}

export default function RootLayout() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    async function prepare() {
      try {
        // Aquí puedes cargar recursos, fuentes, etc.
        await new Promise(resolve => setTimeout(resolve, 500));
      } catch (e) {
        console.warn(e);
      } finally {
        setIsReady(true);
        await SplashScreen.hideAsync();
      }
    }

    prepare();
  }, []);

  if (!isReady) {
    return (
      <View style={styles.splashContainer} />
    );
  }

  return (
    <AuthProvider>
      <FavoritesProvider>
        <NavigationHandler />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="event/[id]" />
          <Stack.Screen name="success" />
          <Stack.Screen name="cancel" />
          <Stack.Screen name="validate" />
          <Stack.Screen name="validate-event" />
          <Stack.Screen name="settings" />
        </Stack>
      </FavoritesProvider>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
});

