import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Image as RNImage,
  ScrollView,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { apiService } from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import { Event } from '@sport-ev/types';
import { resolveImageUrl } from '@/constants/env';

interface EventWithBanner extends Event {
  bannerImage?: string | null;
}

export default function ValidateEventScreen() {
  const [events, setEvents] = useState<EventWithBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();

  useEffect(() => {
    loadEvents();
  }, []);

  const loadEvents = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await apiService.getStaffEvent();
      if (data.events && data.events.length > 0) {
        setEvents(data.events);
      } else {
        setError(data.error || 'No hay eventos activos para validar');
        setEvents([]);
      }
    } catch (err: any) {
      console.error('Error loading events:', err);
      setError(err.response?.data?.error || 'Error al cargar los eventos');
      setEvents([]);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenScanner = (eventId: string) => {
    router.push({
      pathname: '/validate',
      params: { eventId },
    });
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.centerContent, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color="#ef4444" />
        <Text style={styles.loadingText}>Cargando eventos...</Text>
      </View>
    );
  }

  if (error && events.length === 0) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.replace('/(tabs)/profile')} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <Text style={styles.title}>Lector QR</Text>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.centerContent}>
          <Ionicons name="calendar-outline" size={64} color="#ef4444" />
          <Text style={styles.errorText}>{error || 'No hay eventos activos'}</Text>
          <Text style={styles.errorSubtext}>
            No hay eventos activos asignados a tu organizador para validar tickets.
          </Text>
          <TouchableOpacity style={styles.button} onPress={loadEvents}>
            <Text style={styles.buttonText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/(tabs)/profile')} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>Lector QR</Text>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.content}>
        <Text style={styles.sectionTitle}>Eventos a Validar</Text>
        <Text style={styles.sectionSubtitle}>
          Haz clic en el banner del evento para abrir el lector QR
        </Text>

        {events.length === 0 ? (
          <View style={styles.centerContent}>
            <Ionicons name="calendar-outline" size={64} color="#ef4444" />
            <Text style={styles.errorText}>No hay eventos activos</Text>
          </View>
        ) : (
          events.map((event) => (
            <TouchableOpacity 
              key={event.id}
              style={styles.eventCard}
              onPress={() => handleOpenScanner(event.id)}
              activeOpacity={0.7}
            >
              {/* Mostrar banner si existe, sino mostrar imagen del evento */}
              {(event.bannerImage || event.imageUrl) && (
                <View style={styles.bannerContainer}>
                  <RNImage
                    source={{ uri: resolveImageUrl(event.bannerImage || event.imageUrl) }}
                    style={styles.eventBanner}
                    resizeMode="cover"
                  />
                  <View style={styles.bannerOverlay}>
                    <Ionicons name="qr-code" size={32} color="#fff" />
                    <Text style={styles.bannerText}>Toca para validar tickets</Text>
                  </View>
                </View>
              )}
              <View style={styles.eventContent}>
                <Text style={styles.eventName}>{event.name}</Text>
                <View style={styles.eventDetails}>
                  <View style={styles.eventDetailRow}>
                    <Ionicons name="calendar-outline" size={16} color="#9ca3af" />
                    <Text style={styles.eventDetailText}>
                      {new Date(event.date).toLocaleDateString('es-ES', {
                        weekday: 'long',
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </Text>
                  </View>
                  <View style={styles.eventDetailRow}>
                    <Ionicons name="location-outline" size={16} color="#9ca3af" />
                    <Text style={styles.eventDetailText}>{event.location}</Text>
                  </View>
                  {event.category && (
                    <View style={styles.eventDetailRow}>
                      <Ionicons name="pricetag-outline" size={16} color="#9ca3af" />
                      <Text style={styles.eventDetailText}>{event.category}</Text>
                    </View>
                  )}
                </View>
              </View>
            </TouchableOpacity>
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#000',
    borderBottomWidth: 1,
    borderBottomColor: '#1f1f1f',
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  loadingText: {
    color: '#fff',
    marginTop: 16,
    fontSize: 16,
  },
  content: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: '#9ca3af',
    marginBottom: 24,
  },
  eventCard: {
    backgroundColor: '#1f1f1f',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#333',
    marginBottom: 16,
  },
  bannerContainer: {
    position: 'relative',
    width: '100%',
    height: 200,
  },
  eventBanner: {
    width: '100%',
    height: 200,
    backgroundColor: '#333',
  },
  bannerOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bannerText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  eventContent: {
    padding: 16,
  },
  eventName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 12,
  },
  eventDetails: {
    gap: 8,
    marginBottom: 16,
  },
  eventDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  eventDetailText: {
    fontSize: 14,
    color: '#9ca3af',
  },
  scanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ef4444',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 8,
    gap: 8,
    marginTop: 8,
  },
  scanButtonText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
    textAlign: 'center',
  },
  errorText: {
    color: '#ef4444',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
    textAlign: 'center',
  },
  errorSubtext: {
    color: '#9ca3af',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
    marginBottom: 24,
  },
  button: {
    backgroundColor: '#ef4444',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 8,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

