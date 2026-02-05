import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image as RNImage,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
  Modal,
  FlatList,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { apiService } from '@/services/api';
import { useAuth } from '@/hooks/useAuth';
import { Event, TicketType } from '@sport-ev/types';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { Ionicons } from '@expo/vector-icons';
import { resolveImageUrl } from '@/constants/env';
import { calculatePricing } from '@sport-ev/lib';

interface SelectedTicket {
  ticketTypeId: string;
  quantity: number;
}

export default function EventDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { isAuthenticated } = useAuth();
  const [event, setEvent] = useState<Event | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [showCategories, setShowCategories] = useState(false);
  const [selectedTickets, setSelectedTickets] = useState<{ [ticketTypeId: string]: number }>({});
  const router = useRouter();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    loadEvent();
    loadEvents();
  }, [id]);


  const loadEvent = async () => {
    try {
      const data = await apiService.getEvent(id);
      setEvent(data);
    } catch (error) {
      Alert.alert('Error', 'No se pudo cargar el evento');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const loadEvents = async () => {
    try {
      const data = await apiService.getEvents();
      setEvents(data.events || []);
    } catch (error) {
      console.error('Error loading events:', error);
    }
  };

  // Inicializar cantidades cuando se carga el evento
  useEffect(() => {
    if (event?.ticketTypes && event.ticketTypes.length > 0) {
      const initial: { [key: string]: number } = {};
      event.ticketTypes.forEach((tt) => {
        initial[tt.id] = 0;
      });
      setSelectedTickets(initial);
    }
  }, [event]);

  const updateQuantity = (ticketTypeId: string, delta: number) => {
    setSelectedTickets((prev) => {
      const current = prev[ticketTypeId] || 0;
      const newQuantity = Math.max(0, current + delta);
      return { ...prev, [ticketTypeId]: newQuantity };
    });
  };

  const getTotalPrice = (): number => {
    if (!event?.ticketTypes) return 0;
    return event.ticketTypes.reduce((total, tt) => {
      const quantity = selectedTickets[tt.id] || 0;
      if (quantity === 0) return total;
      const pricing = calculatePricing(tt.price);
      return total + pricing.finalPrice * quantity;
    }, 0);
  };

  const getTotalFees = (): number => {
    if (!event?.ticketTypes) return 0;
    return event.ticketTypes.reduce((total, tt) => {
      const quantity = selectedTickets[tt.id] || 0;
      if (quantity === 0) return total;
      const pricing = calculatePricing(tt.price);
      return total + pricing.totalFee * quantity;
    }, 0);
  };

  const getBasePrice = (): number => {
    if (!event?.ticketTypes) return 0;
    return event.ticketTypes.reduce((total, tt) => {
      const quantity = selectedTickets[tt.id] || 0;
      return total + tt.price * quantity;
    }, 0);
  };

  const getSelectedItems = (): Array<{ ticketTypeId: string; quantity: number }> => {
    return Object.entries(selectedTickets)
      .filter(([_, quantity]) => quantity > 0)
      .map(([ticketTypeId, quantity]) => ({
        ticketTypeId,
        quantity,
      }));
  };

  const handlePurchase = async () => {
    if (!event) return;

    // Verificar autenticación antes de proceder
    if (!isAuthenticated) {
      Alert.alert(
        'Iniciar Sesión Requerido',
        'Debes iniciar sesión para comprar entradas',
        [
          { text: 'Cancelar', style: 'cancel' },
          { 
            text: 'Iniciar Sesión', 
            onPress: () => router.push('/(auth)/login')
          }
        ]
      );
      return;
    }

    const items = getSelectedItems();
    if (items.length === 0) {
      Alert.alert('Error', 'Por favor selecciona al menos una entrada');
      return;
    }

    setPurchasing(true);
    try {
      // Verificar que el token existe antes de hacer la petición
      const token = await apiService.getToken();
      if (!token) {
        Alert.alert(
          'Sesión Expirada',
          'Tu sesión ha expirado. Por favor, inicia sesión nuevamente',
          [
            { text: 'Cancelar', style: 'cancel' },
            { 
              text: 'Iniciar Sesión', 
              onPress: () => router.push('/(auth)/login')
            }
          ]
        );
        setPurchasing(false);
        return;
      }

      // Llamar al endpoint de checkout de Stripe con todos los items
      const { url, sessionId } = await apiService.checkout(event.id, undefined, 1, items);

      if (!url) {
        Alert.alert('Error', 'No se pudo crear la sesión de pago');
        setPurchasing(false);
        return;
      }

      // Abrir Stripe Checkout en WebBrowser
      // Stripe redirigirá automáticamente a sportev://success o sportev://cancel
      // El deep link handler en _layout.tsx capturará la redirección automáticamente
      const result = await WebBrowser.openBrowserAsync(url, {
        showInRecents: true,
        enableBarCollapsing: false,
      });

      console.log('[Purchase] WebBrowser closed, result:', result.type);
      
      // NOTA: WebBrowser puede retornar "cancel" incluso cuando el pago fue exitoso
      // porque el deep link (sportev://success) cierra el navegador.
      // Por lo tanto, NO confiamos en result.type y siempre verificamos el pago.
      
      // Esperar un momento para que el deep link se procese
      // El deep link debería redirigir automáticamente a /success o /cancel
      // Esperar 2 segundos para dar tiempo al deep link de procesarse
      console.log('[Purchase] Esperando 2 segundos para que el deep link se procese...');
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      // Verificar si el pago fue exitoso
      // El deep link puede no funcionar siempre, así que siempre verificamos
      console.log('[Purchase] Iniciando verificación del pago...');

      // Verificar si el pago fue exitoso
      // Aumentar tiempo de espera ya que el webhook puede tardar más con Neon
      let paymentFound = false;
      const maxAttempts = 12; // 12 intentos para dar más tiempo
      const delayMs = 2500; // 2.5 segundos entre intentos (total ~30 segundos)
      
      console.log(`[Purchase] Verificando pago para sesión: ${sessionId}`);
      
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        if (attempt > 1) {
          await new Promise(resolve => setTimeout(resolve, delayMs));
        }
        
        try {
          const ticketsData = await apiService.getTickets();
          const tickets = Array.isArray(ticketsData) ? ticketsData : [];
          
          console.log(`[Purchase] Intento ${attempt}/${maxAttempts}: Obtenidos ${tickets.length} tickets totales`);
          console.log(`[Purchase] Buscando sessionId: ${sessionId}`);
          
          // Debug: mostrar todos los sessionIds encontrados
          const allSessionIds = tickets
            .map((t: any) => t.stripeSessionId)
            .filter(Boolean);
          console.log(`[Purchase] SessionIds encontrados en tickets:`, allSessionIds);
          
          // Buscar tickets por sessionId (más confiable)
          const matchingTickets = tickets.filter((ticket: any) => {
            // Priorizar búsqueda por sessionId
            if (ticket.stripeSessionId === sessionId) {
              console.log(`[Purchase] ✅ Ticket encontrado por sessionId:`, {
                id: ticket.id,
                status: ticket.status,
                sessionId: ticket.stripeSessionId,
                eventId: ticket.eventId,
              });
              // Aceptar si está PAID o PENDING (el webhook puede estar procesando)
              return ticket.status === 'PAID' || ticket.status === 'PENDING';
            }
            
            // Fallback: buscar por fecha y eventId (solo si no hay sessionId)
            if (!ticket.stripeSessionId) {
              const ticketDate = new Date(ticket.createdAt);
              const now = new Date();
              const diffMinutes = (now.getTime() - ticketDate.getTime()) / (1000 * 60);
              const isRecent = diffMinutes < 15; // Aumentado de 10 a 15 minutos
              const matchesEvent = ticket.eventId === event.id;
              const isPaid = ticket.status === 'PAID';
              
              if (isRecent && matchesEvent && isPaid) {
                console.log(`[Purchase] ✅ Ticket encontrado por fecha/eventId:`, {
                  id: ticket.id,
                  status: ticket.status,
                  eventId: ticket.eventId,
                  minutesAgo: diffMinutes.toFixed(2),
                });
              }
              
              return isRecent && matchesEvent && isPaid;
            }
            
            return false;
          });
          
          if (matchingTickets.length > 0) {
            console.log(`[Purchase] ✅ Pago encontrado en intento ${attempt}/${maxAttempts}:`, matchingTickets.length, 'tickets');
            console.log(`[Purchase] 🎫 Tickets encontrados:`, matchingTickets.map((t: any) => ({
              id: t.id,
              sessionId: t.stripeSessionId,
              status: t.status,
              eventId: t.eventId,
            })));
            paymentFound = true;
            setPurchasing(false); // Detener el spinner antes de navegar
            console.log(`[Purchase] 🚀 Redirigiendo a /success con session_id: ${sessionId}`);
            router.push({
              pathname: '/success',
              params: { session_id: sessionId },
            });
            return; // Salir de la función completamente
          } else {
            console.log(`[Purchase] ⏳ Intento ${attempt}/${maxAttempts}: No se encontraron tickets con sessionId=${sessionId}`);
            // Debug: mostrar tickets recientes para debugging
            const recentTickets = tickets.filter((t: any) => {
              const ticketDate = new Date(t.createdAt);
              const now = new Date();
              const diffMinutes = (now.getTime() - ticketDate.getTime()) / (1000 * 60);
              return diffMinutes < 5;
            });
            if (recentTickets.length > 0) {
              console.log(`[Purchase] Tickets recientes (últimos 5 min):`, recentTickets.map((t: any) => ({
                id: t.id,
                sessionId: t.stripeSessionId,
                status: t.status,
                eventId: t.eventId,
                createdAt: t.createdAt,
              })));
            }
          }
        } catch (error) {
          console.error(`[Purchase] Error en intento ${attempt}:`, error);
        }
      }
      
      // Solo redirigir a cancel si realmente no se encontró el pago después de todos los intentos
      if (!paymentFound) {
        console.warn(`[Purchase] ⚠️ No se encontró el pago después de ${maxAttempts} intentos.`);
        console.warn(`[Purchase] ⚠️ SessionId buscado: ${sessionId}`);
        console.warn(`[Purchase] ⚠️ Esto puede indicar que el webhook no procesó los tickets o tardó más de lo esperado.`);
        console.warn(`[Purchase] ⚠️ Los tickets pueden aparecer en "Mis Entradas" en breve.`);
        // NO redirigir automáticamente a cancel - dejar que el usuario verifique en "Mis Entradas"
        // router.push('/cancel');
      }

      setPurchasing(false);
    } catch (error: any) {
      console.error('Checkout error:', error);
      
      // Manejar error 401 específicamente
      if (error.response?.status === 401) {
        Alert.alert(
          'Sesión Expirada',
          'Tu sesión ha expirado. Por favor, inicia sesión nuevamente para continuar con la compra',
          [
            { text: 'Cancelar', style: 'cancel' },
            { 
              text: 'Iniciar Sesión', 
              onPress: () => router.push('/(auth)/login')
            }
          ]
        );
      } else {
        Alert.alert(
          'Error',
          error.response?.data?.error || 'Error al procesar la compra. Intenta nuevamente.'
        );
      }
    } finally {
      setPurchasing(false);
    }
  };

  // Group events by category
  const groupEventsByCategory = () => {
    const grouped: { [key: string]: Event[] } = {};
    if (!events || !Array.isArray(events)) {
      return grouped;
    }
    events.forEach((evt) => {
      const category = evt.category || 'Otros';
      if (!grouped[category]) {
        grouped[category] = [];
      }
      grouped[category].push(evt);
    });
    return grouped;
  };

  const groupedEvents = groupEventsByCategory();
  const categories = Object.keys(groupedEvents);

  const handleNavPress = (screen: string) => {
    if (screen === 'events') {
      router.replace('/(tabs)/');
    } else if (screen === 'profile') {
      router.replace('/(tabs)/profile');
    }
    // Calendar functionality can be added later
  };

  if (loading || !event) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#ef4444" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Fixed Logo at Top */}
      <View style={[styles.logoContainer, { paddingTop: insets.top + 8 }]}>
        <RNImage
          source={require('../assets/sport.ev-red-letters.png')}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>

      <ScrollView 
        style={[styles.scrollView, { paddingTop: insets.top + 100 }]} 
        contentContainerStyle={{ paddingBottom: 250 + insets.bottom }}
        showsVerticalScrollIndicator={false}
      >
        {/* Banner vertical centralizado */}
        <View style={styles.bannerContainer}>
          {event.imageUrl ? (
            <RNImage source={{ uri: resolveImageUrl(event.imageUrl) }} style={styles.banner} />
          ) : (
            <View style={styles.placeholderBanner}>
              <Ionicons name="image-outline" size={64} color="#666" />
              <Text style={styles.placeholderText}>Sin imagen</Text>
            </View>
          )}
        </View>

        {/* Content centralized */}
        <View style={styles.content}>
            <Text style={styles.name}>{event.name}</Text>
            <View style={styles.categoryContainer}>
              <Text style={styles.category}>{event.category}</Text>
            </View>

            <View style={styles.infoRow}>
              <Ionicons name="calendar-outline" size={20} color="#ef4444" />
              <Text style={styles.infoText}>
                {format(new Date(event.date), "EEEE, d 'de' MMMM 'de' yyyy", {
                  locale: es,
                })}
              </Text>
            </View>

            <View style={styles.infoRow}>
              <Ionicons name="location-outline" size={20} color="#ef4444" />
              <Text style={styles.infoText}>{event.location}</Text>
            </View>

            {event.description && (
              <View style={styles.descriptionContainer}>
                <Text style={styles.descriptionTitle}>Descripción</Text>
                <Text style={styles.description}>{event.description}</Text>
              </View>
            )}

            {/* Tipos de Entradas */}
            {event.ticketTypes && event.ticketTypes.length > 0 && (
              <View style={styles.ticketTypesContainer}>
                <Text style={styles.ticketTypesTitle}>Tipos de Entradas</Text>
                {event.ticketTypes.map((ticketType) => {
                  const pricing = calculatePricing(ticketType.price);
                  const quantity = selectedTickets[ticketType.id] || 0;
                  return (
                  <View key={ticketType.id} style={styles.ticketTypeRow}>
                    <View style={styles.ticketTypeInfo}>
                      <Text style={styles.ticketTypeName}>{ticketType.name}</Text>
                      <View>
                        <Text style={styles.ticketTypePrice}>€{ticketType.price.toFixed(2)}</Text>
                        {quantity > 0 && (
                          <Text style={styles.ticketTypeFinalPrice}>
                            Final: €{pricing.finalPrice.toFixed(2)} c/u
                          </Text>
                        )}
                      </View>
                    </View>
                    <View style={styles.quantitySelector}>
                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={() => updateQuantity(ticketType.id, -1)}
                        disabled={!selectedTickets[ticketType.id] || selectedTickets[ticketType.id] === 0}
                      >
                        <Ionicons
                          name="remove"
                          size={20}
                          color={
                            selectedTickets[ticketType.id] && selectedTickets[ticketType.id] > 0
                              ? '#fff'
                              : '#666'
                          }
                        />
                      </TouchableOpacity>
                      <Text style={styles.quantityText}>
                        {selectedTickets[ticketType.id] || 0}
                      </Text>
                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={() => updateQuantity(ticketType.id, 1)}
                      >
                        <Ionicons name="add" size={20} color="#fff" />
                      </TouchableOpacity>
                    </View>
                  </View>
                  );
                })}
              </View>
            )}

            {/* Pricing Breakdown */}
            {getTotalPrice() > 0 && (
              <View style={styles.pricingContainer}>
                <View style={styles.pricingRow}>
                  <Text style={styles.pricingLabel}>Precio base</Text>
                  <Text style={styles.pricingValue}>€{getBasePrice().toFixed(2)}</Text>
                </View>
                <View style={styles.pricingRow}>
                  <Text style={styles.pricingLabel}>Tasas (€0.99 + 3%)</Text>
                  <Text style={styles.pricingValue}>€{getTotalFees().toFixed(2)}</Text>
                </View>
                <View style={[styles.pricingRow, styles.pricingTotalRow]}>
                  <Text style={styles.pricingTotalLabel}>Precio final</Text>
                  <Text style={styles.pricingTotalValue}>€{getTotalPrice().toFixed(2)}</Text>
                </View>
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.button,
                (purchasing || getTotalPrice() === 0) && styles.buttonDisabled,
              ]}
              onPress={handlePurchase}
              disabled={purchasing || getTotalPrice() === 0}
            >
              {purchasing ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <>
                  <Ionicons name="ticket-outline" size={20} color="#fff" />
                  <Text style={styles.buttonText}>
                    {getTotalPrice() > 0
                      ? `Comprar · €${getTotalPrice().toFixed(2)}`
                      : 'Selecciona entradas'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Fixed Bottom Navbar */}
      <View style={[styles.bottomNavbar, { paddingBottom: insets.bottom + 12 }]}>
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => handleNavPress('events')}
        >
          <Ionicons name="calendar" size={24} color="#ef4444" />
          <Text style={styles.navText}>Eventos</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => setShowCategories(true)}
        >
          <Ionicons name="grid" size={24} color="#ef4444" />
          <Text style={styles.navText}>Categorias</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.navItem}
          onPress={() => handleNavPress('profile')}
        >
          <Ionicons name="person" size={24} color="#ef4444" />
          <Text style={styles.navText}>Perfil</Text>
        </TouchableOpacity>
      </View>

      {/* Categories Modal */}
      <Modal
        visible={showCategories}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowCategories(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Categorías</Text>
              <TouchableOpacity onPress={() => setShowCategories(false)}>
                <Ionicons name="close" size={28} color="#fff" />
              </TouchableOpacity>
            </View>
            <FlatList
              data={categories}
              keyExtractor={(item) => item}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={styles.categoryItem}
                  onPress={() => {
                    setShowCategories(false);
                    router.replace('/(tabs)/');
                  }}
                >
                  <Text style={styles.categoryItemText}>{item}</Text>
                  <Text style={styles.categoryItemCount}>
                    {groupedEvents[item].length} eventos
                  </Text>
                </TouchableOpacity>
              )}
              ListEmptyComponent={
                <View style={styles.emptyCategories}>
                  <Text style={styles.emptyText}>No hay categorías disponibles</Text>
                </View>
              }
            />
          </View>
        </View>
      </Modal>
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
  logoContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    borderBottomWidth: 2,
    borderBottomColor: '#ef4444',
    // Efecto neon con brillo hacia abajo
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.9,
    shadowRadius: 20,
    elevation: 10,
  },
  logo: {
    width: 80,
    height: 27,
  },
  neonLine: {
    position: 'absolute',
    top: 100,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: '#ef4444',
    // Efecto neon con brillo hacia abajo - igual que EventsScreen
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 1,
    shadowRadius: 30,
    elevation: 15,
    zIndex: 99,
  },
  scrollView: {
    flex: 1,
  },
  bannerContainer: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  banner: {
    width: '100%',
    maxWidth: 280,
    height: 400,
    resizeMode: 'cover',
    borderRadius: 16,
  },
  placeholderBanner: {
    width: '100%',
    maxWidth: 280,
    height: 400,
    backgroundColor: '#1f1f1f',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  placeholderText: {
    color: '#666',
    fontSize: 16,
    marginTop: 12,
  },
  content: {
    padding: 20,
    alignItems: 'center',
  },
  name: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 12,
    textAlign: 'center',
  },
  categoryContainer: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginBottom: 20,
  },
  category: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    width: '100%',
    justifyContent: 'center',
  },
  infoText: {
    fontSize: 16,
    color: '#fff',
    marginLeft: 12,
    textAlign: 'center',
  },
  descriptionContainer: {
    marginTop: 8,
    marginBottom: 24,
    width: '100%',
    alignItems: 'center',
  },
  descriptionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 8,
    textAlign: 'center',
  },
  description: {
    fontSize: 14,
    color: '#9ca3af',
    lineHeight: 22,
    textAlign: 'center',
  },
  ticketTypesContainer: {
    backgroundColor: '#1f1f1f',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    width: '100%',
  },
  ticketTypesTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
    textAlign: 'center',
  },
  ticketTypeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  ticketTypeInfo: {
    flex: 1,
  },
  ticketTypeName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 4,
  },
  ticketTypePrice: {
    fontSize: 14,
    color: '#ef4444',
    fontWeight: '600',
  },
  ticketTypeFinalPrice: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
  },
  quantitySelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  quantityButton: {
    backgroundColor: '#333',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    minWidth: 30,
    textAlign: 'center',
  },
  pricingContainer: {
    backgroundColor: '#1f1f1f',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    width: '100%',
  },
  pricingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  pricingLabel: {
    fontSize: 14,
    color: '#9ca3af',
  },
  pricingValue: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '500',
  },
  pricingTotalRow: {
    borderTopWidth: 1,
    borderTopColor: '#333',
    marginTop: 8,
    paddingTop: 12,
  },
  pricingTotalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  pricingTotalValue: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ef4444',
  },
  totalContainer: {
    backgroundColor: '#1f1f1f',
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  totalLabel: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  totalPrice: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ef4444',
  },
  button: {
    backgroundColor: '#ef4444',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  bottomNavbar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: '#000',
    borderTopWidth: 1,
    borderTopColor: '#1f1f1f',
    paddingTop: 12,
    zIndex: 10,
  },
  navItem: {
    alignItems: 'center',
    flex: 1,
  },
  navText: {
    color: '#ef4444',
    fontSize: 12,
    marginTop: 4,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#1f1f1f',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '70%',
    paddingBottom: 40,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  categoryItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  categoryItemText: {
    fontSize: 18,
    color: '#fff',
    fontWeight: '600',
  },
  categoryItemCount: {
    fontSize: 14,
    color: '#9ca3af',
  },
  emptyCategories: {
    padding: 40,
    alignItems: 'center',
  },
  emptyText: {
    color: '#9ca3af',
    fontSize: 16,
  },
});

