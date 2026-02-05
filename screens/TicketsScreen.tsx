import { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Image as RNImage,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { apiService } from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import { Ticket } from '@sport-ev/types';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Ionicons } from '@expo/vector-icons';
import { AxiosError } from 'axios';

export default function TicketsScreen() {
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (isAuthenticated && !authLoading) {
      loadTickets();
    } else if (!authLoading && !isAuthenticated) {
      setLoading(false);
      setError('Debes iniciar sesión para ver tus entradas');
    }
  }, [isAuthenticated, authLoading]);

  const loadTickets = async () => {
    try {
      setError(null);
      const data = await apiService.getTickets();
      setTickets(data || []);
    } catch (error) {
      const axiosError = error as AxiosError;
      if (axiosError.response?.status === 401) {
        // No mostrar error, solo establecer tickets vacíos
        setTickets([]);
      } else {
        console.error('Error loading tickets:', error);
        setError('Error al cargar las entradas. Intenta nuevamente.');
        setTickets([]);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadTickets();
  };

  const handleDeleteTickets = async (ticketsToDelete: Ticket[]) => {
    // Confirmar eliminación
    const ticketIds = ticketsToDelete.map(t => t.id);
    const eventName = ticketsToDelete[0]?.event?.name || 'esta entrada';
    
    // Mostrar confirmación
    Alert.alert(
      'Eliminar entrada',
      `¿Estás seguro de que deseas eliminar ${ticketsToDelete.length === 1 ? 'esta entrada' : 'estas entradas'} de "${eventName}"?`,
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            try {
              // Eliminar cada ticket
              for (const ticketId of ticketIds) {
                try {
                  await apiService.deleteTicket(ticketId);
                } catch (ticketError: any) {
                  // Si hay un error específico, mostrarlo
                  const errorMessage = ticketError?.response?.data?.error || 
                                      ticketError?.message || 
                                      'No se pudo eliminar la entrada';
                  console.error(`Error deleting ticket ${ticketId}:`, ticketError);
                  
                  // Mostrar el error específico
                  Alert.alert(
                    'Error al eliminar',
                    errorMessage,
                    [{ text: 'OK' }]
                  );
                  return; // Salir si hay error
                }
              }
              
              // Recargar tickets solo si todo fue exitoso
              await loadTickets();
            } catch (error: any) {
              console.error('Error deleting tickets:', error);
              const errorMessage = error?.response?.data?.error || 
                                  error?.message || 
                                  'No se pudieron eliminar las entradas. Intenta nuevamente.';
              Alert.alert('Error', errorMessage);
            }
          },
        },
      ]
    );
  };

  // Agrupar tickets por evento y sesión de Stripe
  // Si no hay sessionId, agrupar por evento y fecha de creación (misma hora)
  const groupedTickets = tickets.reduce((acc, ticket) => {
    const eventId = ticket.eventId;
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
    
    // Determinar si el grupo está usado basado en status y validated
    const ticketStatus = (ticket as any).status || 'PENDING';
    const isValid = ticket.isValid && ticketStatus !== 'USED' && !(ticket as any).validated;
    
    if (!acc[key]) {
      acc[key] = {
        event: ticket.event,
        tickets: [],
        isValid: isValid,
        status: ticketStatus,
        validated: (ticket as any).validated || false,
      };
    }
    acc[key].tickets.push(ticket);
    // Actualizar estado del grupo si algún ticket está usado
    if (!isValid) {
      acc[key].isValid = false;
      acc[key].status = 'USED';
      acc[key].validated = true;
    }
    return acc;
  }, {} as Record<string, { event: Ticket['event']; tickets: Ticket[]; isValid: boolean; status: string; validated: boolean }>);

  const renderTicketGroup = ({ item }: { item: { event: Ticket['event']; tickets: Ticket[]; isValid: boolean; status: string; validated: boolean } }) => {
    // Ordenar tickets por tipo para mostrar consistentemente
    const sortedTickets = [...item.tickets].sort((a, b) => {
      const aType = a.ticketType?.name || '';
      const bType = b.ticketType?.name || '';
      return aType.localeCompare(bType);
    });

    return (
      <View style={styles.ticketCard}>
        <View style={styles.ticketHeader}>
          <View style={styles.ticketInfo}>
            <Text style={styles.eventName}>
              {item.event?.name || 'Evento sin nombre'}
            </Text>
            <Text style={styles.ticketDate}>
              {item.event?.date &&
                format(new Date(item.event.date), "d MMM yyyy", { locale: es })}
            </Text>
          </View>
          <View
            style={[
              styles.statusBadge,
              item.isValid && !item.validated && item.status !== 'USED' ? styles.statusValid : styles.statusInvalid,
            ]}
          >
            <Text style={styles.statusText}>
              {item.isValid && !item.validated && item.status !== 'USED' ? 'Válida' : 'Usada'}
            </Text>
          </View>
        </View>
        
        {/* Botón eliminar - solo mostrar si el ticket está usado */}
        {(item.validated || item.status === 'USED') && (
          <TouchableOpacity
            style={styles.deleteButton}
            onPress={() => handleDeleteTickets(item.tickets)}
          >
            <Ionicons name="trash-outline" size={18} color="#ef4444" />
            <Text style={styles.deleteButtonText}>Eliminar</Text>
          </TouchableOpacity>
        )}
        <View style={styles.ticketDetails}>
          <View style={styles.detailRow}>
            <Ionicons name="location-outline" size={16} color="#9ca3af" />
            <Text style={styles.detailText}>
              {item.event?.location || 'Ubicación no disponible'}
            </Text>
          </View>
          
          {/* Mostrar cada tipo de entrada en una fila separada */}
          {sortedTickets
            .filter(t => t.ticketType)
            .map((ticket, index) => (
              <View key={ticket.id || index} style={styles.detailRow}>
                <Ionicons name="ticket-outline" size={16} color="#9ca3af" />
                <Text style={styles.detailText}>
                  {ticket.quantity > 1 
                    ? `${ticket.quantity} entradas ${ticket.ticketType!.name}`
                    : `1 entrada ${ticket.ticketType!.name}`
                  }
                </Text>
              </View>
            ))}
          
          {/* Mostrar un solo QR (el primero de la compra) */}
          {sortedTickets[0]?.qrCode && (
            <View style={styles.qrContainer}>
              <RNImage
                source={{ uri: sortedTickets[0].qrCode }}
                style={styles.qrCodeImage}
                resizeMode="contain"
              />
              <Text style={styles.qrLabel}>Código QR de la entrada</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  if (authLoading || loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#ef4444" />
      </View>
    );
  }


  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Mis Entradas</Text>
      </View>
      {error && (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={20} color="#ef4444" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
      <FlatList
        data={Object.values(groupedTickets)}
        renderItem={renderTicketGroup}
        keyExtractor={(item, index) => `${item.event?.id}-${index}`}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#ef4444"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="ticket-outline" size={64} color="#9ca3af" />
            <Text style={styles.emptyText}>No tienes entradas aún</Text>
            <Text style={styles.emptySubtext}>
              Compra entradas para tus eventos favoritos
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  header: {
    padding: 20,
    paddingTop: 60,
    backgroundColor: '#000',
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  list: {
    padding: 16,
  },
  ticketCard: {
    backgroundColor: '#1f1f1f',
    borderRadius: 16,
    marginBottom: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  ticketHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  ticketInfo: {
    flex: 1,
  },
  eventName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  ticketDate: {
    fontSize: 14,
    color: '#9ca3af',
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  statusValid: {
    backgroundColor: '#22c55e',
  },
  statusInvalid: {
    backgroundColor: '#ef4444',
  },
  statusText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  ticketDetails: {
    borderTopWidth: 1,
    borderTopColor: '#333',
    paddingTop: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#9ca3af',
    marginLeft: 8,
  },
  qrContainer: {
    marginTop: 16,
    alignItems: 'center',
    padding: 16,
    backgroundColor: '#000',
    borderRadius: 8,
  },
  qrCodeImage: {
    width: 200,
    height: 200,
    marginBottom: 12,
  },
  qrLabel: {
    fontSize: 12,
    color: '#9ca3af',
    textAlign: 'center',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '600',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtext: {
    color: '#9ca3af',
    fontSize: 14,
    textAlign: 'center',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    padding: 12,
    marginHorizontal: 16,
    marginTop: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ef4444',
    gap: 8,
  },
  errorText: {
    flex: 1,
    color: '#ef4444',
    fontSize: 14,
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ef4444',
  },
  deleteButtonText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '600',
  },
  loginButton: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 16,
  },
  loginButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

