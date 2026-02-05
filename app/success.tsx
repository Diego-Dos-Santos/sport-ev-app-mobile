import { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, Image as RNImage } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { apiService } from '@/services/api';

interface Ticket {
  id: string;
  qrCode: string;
  status: string;
  quantity: number;
  stripeSessionId?: string;
  createdAt: string;
  event: {
    id: string;
    name: string;
    date: string;
    location: string;
  };
  ticketType?: {
    id: string;
    name: string;
  };
}

export default function SuccessScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ session_id?: string }>();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Recargar cuando cambie el session_id
    if (params.session_id) {
      console.log('[Success] Session ID recibido:', params.session_id);
      // Esperar un momento para que el webhook procese el pago
      const timer = setTimeout(() => {
        loadTickets();
      }, 2000);

      return () => clearTimeout(timer);
    } else {
      // Si no hay session_id, cargar inmediatamente
      loadTickets();
    }
  }, [params.session_id]);

  const loadTickets = async () => {
    try {
      setError(null);
      setLoading(true);
      console.log('[Success] Cargando tickets...');
      
      // Recargar tickets para obtener los nuevos
      const data = await apiService.getTickets();
      console.log('[Success] Tickets obtenidos:', data?.length || 0);
      
      // Si tenemos session_id, filtrar por ese session_id
      // Si no, filtrar por tickets recientes (últimos 5 minutos)
      let filteredTickets: Ticket[] = [];
      
      if (params.session_id) {
        console.log('[Success] Filtrando por session_id:', params.session_id);
        // Filtrar por session_id para obtener todos los tickets de esta compra
        filteredTickets = data.filter((ticket: any) => {
          const matches = ticket.stripeSessionId === params.session_id && ticket.status === 'PAID';
          if (matches) {
            console.log('[Success] ✅ Ticket encontrado:', {
              id: ticket.id,
              sessionId: ticket.stripeSessionId,
              status: ticket.status,
              hasQrCode: !!ticket.qrCode,
            });
          }
          return matches;
        });
      } else {
        // Filtrar tickets recientes (últimos 5 minutos)
        filteredTickets = data.filter((ticket: any) => {
          const ticketDate = new Date(ticket.createdAt);
          const now = new Date();
          const diffMinutes = (now.getTime() - ticketDate.getTime()) / (1000 * 60);
          return diffMinutes < 5 && ticket.status === 'PAID';
        });
      }
      
      console.log('[Success] Tickets filtrados:', filteredTickets.length);
      
      if (filteredTickets.length > 0) {
        // Ordenar por tipo de entrada para agrupar visualmente
        filteredTickets.sort((a, b) => {
          const aType = a.ticketType?.name || '';
          const bType = b.ticketType?.name || '';
          return aType.localeCompare(bType);
        });
        setTickets(filteredTickets);
        console.log('[Success] ✅ Tickets cargados exitosamente');
      } else {
        console.log('[Success] ⚠️ No se encontraron tickets, intentando recargar en 3 segundos...');
        // Si no se encuentran tickets, intentar recargar después de 3 segundos
        setTimeout(() => {
          loadTickets();
        }, 3000);
      }
    } catch (error: any) {
      console.error('[Success] Error loading tickets:', error);
      setError('Error al cargar los tickets. Intenta recargar desde "Mis Entradas".');
    } finally {
      setLoading(false);
    }
  };

  const handleGoToTickets = () => {
    router.replace('/(tabs)/tickets');
  };

  const handleGoToEvents = () => {
    router.replace('/(tabs)/');
  };

  if (loading) {
    return (
      <View style={[styles.container, styles.loadingContainer, { paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color="#ef4444" />
        <Text style={styles.loadingText}>Procesando tu pago...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <View style={styles.successIcon}>
          <Ionicons name="checkmark-circle" size={64} color="#10b981" />
        </View>
        <Text style={styles.title}>¡Pago Exitoso!</Text>
        <Text style={styles.subtitle}>Tu compra se ha procesado correctamente</Text>
      </View>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
        {error && (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle" size={24} color="#ef4444" />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {tickets.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>Tus Entradas</Text>
            {(() => {
              // Agrupar tickets por evento Y sesión de Stripe (misma compra)
              // Si no hay sessionId, agrupar por evento y fecha de creación (misma hora)
              const ticketsByEvent = tickets.reduce((acc, ticket) => {
                const eventId = ticket.event?.id || ticket.eventId;
                const sessionId = (ticket as any).stripeSessionId;
                
                // Si hay sessionId, usarlo para agrupar
                // Si no, usar la fecha de creación (tickets creados en la misma hora se agrupan)
                let key: string;
                if (sessionId) {
                  key = `${eventId}-${sessionId}`;
                } else {
                  // Agrupar por evento y fecha (misma hora)
                  const createdAt = new Date(ticket.createdAt);
                  const hourKey = `${createdAt.getFullYear()}-${createdAt.getMonth()}-${createdAt.getDate()}-${createdAt.getHours()}`;
                  key = `${eventId}-${hourKey}`;
                }
                
                if (!acc[key]) {
                  acc[key] = {
                    event: ticket.event,
                    tickets: [],
                  };
                }
                acc[key].tickets.push(ticket);
                return acc;
              }, {} as Record<string, { event: Ticket['event']; tickets: Ticket[] }>);

              return Object.values(ticketsByEvent).map((group, groupIndex) => {
                // Ordenar tickets por tipo para mostrar consistentemente
                const sortedTickets = [...group.tickets]
                  .filter(t => t.ticketType)
                  .sort((a, b) => {
                    const aType = a.ticketType?.name || '';
                    const bType = b.ticketType?.name || '';
                    return aType.localeCompare(bType);
                  });

                return (
                  <View key={groupIndex} style={styles.ticketCard}>
                    <View style={styles.ticketHeader}>
                      <Text style={styles.eventName}>{group.event?.name || 'Evento sin nombre'}</Text>
                      <View style={styles.statusBadge}>
                        <Text style={styles.statusText}>{group.tickets[0]?.status || 'PAID'}</Text>
                      </View>
                    </View>
                    
                    <View style={styles.ticketInfo}>
                      {group.event?.date && (
                        <View style={styles.infoRow}>
                          <Ionicons name="calendar" size={16} color="#9ca3af" />
                          <Text style={styles.infoText}>
                            {new Date(group.event.date).toLocaleDateString('es-ES', {
                              day: 'numeric',
                              month: 'long',
                              year: 'numeric',
                            })}
                          </Text>
                        </View>
                      )}
                      {group.event?.location && (
                        <View style={styles.infoRow}>
                          <Ionicons name="location" size={16} color="#9ca3af" />
                          <Text style={styles.infoText}>{group.event.location}</Text>
                        </View>
                      )}
                      
                      {/* Mostrar cada tipo de entrada en una fila separada */}
                      {sortedTickets.map((ticket, index) => (
                        <View key={ticket.id || index} style={styles.infoRow}>
                          <Ionicons name="ticket" size={16} color="#9ca3af" />
                          <Text style={styles.infoText}>
                            {ticket.quantity > 1 
                              ? `${ticket.quantity} entradas ${ticket.ticketType!.name}`
                              : `1 entrada ${ticket.ticketType!.name}`
                            }
                          </Text>
                        </View>
                      ))}
                    </View>

                    {/* Mostrar un solo QR (el primero de la compra) */}
                    {sortedTickets[0]?.qrCode && (
                      <View style={styles.qrContainer}>
                        <RNImage
                          source={{ uri: sortedTickets[0].qrCode }}
                          style={styles.qrCode}
                          resizeMode="contain"
                        />
                        <Text style={styles.qrLabel}>Código QR de entrada</Text>
                      </View>
                    )}
                  </View>
                );
              });
            })()}
          </>
        ) : (
          <View style={styles.emptyContainer}>
            <Ionicons name="ticket-outline" size={48} color="#9ca3af" />
            <Text style={styles.emptyText}>
              {error || 'Tus entradas aparecerán en "Mis Entradas" en breve'}
            </Text>
          </View>
        )}

        <View style={styles.actions}>
          <TouchableOpacity style={styles.primaryButton} onPress={handleGoToTickets}>
            <Text style={styles.primaryButtonText}>Ver Mis Entradas</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryButton} onPress={handleGoToEvents}>
            <Text style={styles.secondaryButtonText}>Volver a Eventos</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    alignItems: 'center',
    padding: 24,
    borderBottomWidth: 1,
    borderBottomColor: '#1f1f1f',
  },
  successIcon: {
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#9ca3af',
    textAlign: 'center',
  },
  loadingText: {
    color: '#9ca3af',
    marginTop: 16,
    fontSize: 16,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1f1f1f',
    padding: 16,
    borderRadius: 8,
    marginBottom: 20,
    gap: 12,
  },
  errorText: {
    flex: 1,
    color: '#ef4444',
    fontSize: 14,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 16,
  },
  ticketCard: {
    backgroundColor: '#1f1f1f',
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  eventName: {
    flex: 1,
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginRight: 12,
  },
  statusBadge: {
    backgroundColor: '#10b981',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  ticketInfo: {
    gap: 8,
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    color: '#9ca3af',
    fontSize: 14,
  },
  qrContainer: {
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#000',
    borderRadius: 8,
    marginTop: 16,
  },
  qrCode: {
    width: 200,
    height: 200,
    marginBottom: 12,
  },
  qrLabel: {
    color: '#9ca3af',
    fontSize: 12,
    textAlign: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    color: '#9ca3af',
    fontSize: 16,
    textAlign: 'center',
    marginTop: 16,
  },
  actions: {
    gap: 12,
    marginTop: 20,
    marginBottom: 40,
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  primaryButton: {
    backgroundColor: '#ef4444',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  secondaryButton: {
    backgroundColor: '#1f1f1f',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  secondaryButtonText: {
    color: '#fff',
    fontSize: 16,
  },
});

