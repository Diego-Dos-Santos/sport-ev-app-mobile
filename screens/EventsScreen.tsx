import { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image as RNImage,
  RefreshControl,
  ActivityIndicator,
  ScrollView,
  Animated,
  Dimensions,
  FlatList,
  TextInput,
} from 'react-native';
import { useLocalSearchParams, useRouter, useFocusEffect } from 'expo-router';
import { Linking } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFavorites } from '../contexts/FavoritesContext';
import { apiService } from '@/services/api';
import { Event } from '@sport-ev/types';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { resolveImageUrl } from '@/constants/env';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SCREEN_HEIGHT = Dimensions.get('window').height;
const BANNER_HEIGHT = SCREEN_HEIGHT * 0.5;
const CARD_WIDTH = SCREEN_WIDTH * 0.35;
const CARD_HEIGHT = CARD_WIDTH * 1.4;

interface GroupedEvents {
  [category: string]: Event[];
}

export default function EventsScreen() {
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedCard, setSelectedCard] = useState<string | null>(null);
  const [featuredEvents, setFeaturedEvents] = useState<Array<Event & { bannerImage?: string }>>([]);
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const bannerFlatListRef = useRef<FlatList>(null);
  const [sponsorBanners, setSponsorBanners] = useState<Array<{ id: string; imageUrl: string; linkUrl: string }>>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchInput, setShowSearchInput] = useState(false);
  const { favoriteIds, toggleFavorite, isFavorite } = useFavorites();
  const scrollY = useRef(new Animated.Value(0)).current;
  const router = useRouter();
  const params = useLocalSearchParams<{ category?: string }>();
  const insets = useSafeAreaInsets();

  const isInitialMount = useRef(true);

  // Cargar eventos cuando el componente se monta
  useEffect(() => {
    loadEvents();
    loadSponsors();
    isInitialMount.current = false;
  }, []);

  // Recargar eventos cuando la pantalla vuelve a tener foco (navegación de vuelta)
  useFocusEffect(
    useCallback(() => {
      // Solo recargar si no es el primer mount (evitar doble carga inicial)
      if (!isInitialMount.current) {
        loadEvents();
        loadSponsors();
      }
    }, [])
  );


  const loadEvents = async () => {
    try {
      const data = await apiService.getEvents();
      setEvents(data.events || []);
      
      // Set featured events (only approved banners)
      let featured = (data.featuredEvents || []).filter((e: any) => e.bannerImage);
      
      // Deduplicar por evento: solo un banner por evento (el más reciente por featuredRequestId)
      const eventMap = new Map<string, typeof featured[0]>();
      featured.forEach((event: any) => {
        const eventId = event.id;
        const existing = eventMap.get(eventId);
        
        // Si no existe o si este tiene un featuredRequestId más reciente, usar este
        if (!existing || (event.featuredRequestId && (!existing.featuredRequestId || event.featuredRequestId > existing.featuredRequestId))) {
          eventMap.set(eventId, event);
        }
      });
      
      // Convertir el Map a array
      featured = Array.from(eventMap.values());
      console.log(`[EventsScreen] Featured events únicos: ${featured.length} de ${(data.featuredEvents || []).length} totales`);
      
      setFeaturedEvents(featured);
      setCurrentBannerIndex(0);
    } catch (error) {
      console.error('Error loading events:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Auto-rotate banners if more than 1
  useEffect(() => {
    if (featuredEvents.length > 1) {
      const interval = setInterval(() => {
        const nextIndex = (currentBannerIndex + 1) % featuredEvents.length;
        setCurrentBannerIndex(nextIndex);
        bannerFlatListRef.current?.scrollToIndex({ index: nextIndex, animated: true });
      }, 5000); // 5 seconds per banner

      return () => clearInterval(interval);
    }
  }, [featuredEvents.length, currentBannerIndex]);

  const loadSponsors = async () => {
    try {
      const banners = await apiService.getSponsorBanners();
      setSponsorBanners(banners || []);
    } catch (e) {
      setSponsorBanners([]);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadEvents();
    loadSponsors();
  };

  // Filter events based on search query (minimum 2 characters)
  const filterEvents = (): Event[] => {
    if (!events || !Array.isArray(events)) {
      return [];
    }
    
    if (searchQuery.length < 2) {
      return events;
    }
    
    const query = searchQuery.toLowerCase().trim();
    return events.filter((event) => {
      const nameMatch = event.name?.toLowerCase().includes(query);
      const categoryMatch = event.category?.toLowerCase().includes(query);
      const locationMatch = event.location?.toLowerCase().includes(query);
      const descriptionMatch = event.description?.toLowerCase().includes(query);
      
      return nameMatch || categoryMatch || locationMatch || descriptionMatch;
    });
  };

  // Group events by category
  const groupEventsByCategory = (eventsToGroup: Event[]): GroupedEvents => {
    const grouped: GroupedEvents = {};
    if (!eventsToGroup || !Array.isArray(eventsToGroup)) {
      return grouped;
    }
    eventsToGroup.forEach((event) => {
      const category = event.category || 'Otros';
      if (!grouped[category]) {
        grouped[category] = [];
      }
      grouped[category].push(event);
    });
    return grouped;
  };

  const filteredEvents = filterEvents().filter((e) =>
    params.category ? (e.category || '').toLowerCase() === String(params.category).toLowerCase() : true
  );
  const groupedEvents = groupEventsByCategory(filteredEvents);
  const categories = Object.keys(groupedEvents);
  const isCategoryFilter = !!params.category;

  const renderEventCard = (event: Event, index: number) => {
    const isSelected = selectedCard === event.id;
    
    return (
      <TouchableOpacity
        key={event.id}
        style={styles.eventCardWrapper}
        onPress={() => {
          setSelectedCard(isSelected ? null : event.id);
        }}
        activeOpacity={0.8}
      >
        {isSelected ? (
          <View style={styles.eventCardBorderWrapper}>
            <View style={[
              styles.eventCard,
              styles.eventCardSelected,
            ]}>
              <View style={styles.cardContentWrapper}>
                <View style={styles.cardImageContainer}>
                  {event.imageUrl ? (
                    <RNImage
                      source={{ uri: resolveImageUrl(event.imageUrl) }}
                      style={styles.cardImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
                      <Ionicons name="image-outline" size={40} color="#666" />
                    </View>
                  )}
                </View>
                <View style={styles.cardSelectedOverlay}>
                  <View style={styles.cardSelectedContent}>
                    <Text style={styles.cardSelectedFromLabel}>A PARTIR DE</Text>
                    <View style={styles.cardSelectedPriceRow}>
                      <Text style={styles.cardSelectedPrice}>€{event.price.toFixed(2)}</Text>
                    </View>
                    <TouchableOpacity
                      style={styles.cardActionButton}
                      onPress={() => router.push(`/event/${event.id}`)}
                    >
                      <Text style={styles.cardActionButtonText}>Más info</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.eventCard}>
            <View style={styles.cardContentWrapper}>
              <View style={styles.cardImageContainer}>
                {event.imageUrl ? (
                  <RNImage
                    source={{ uri: resolveImageUrl(event.imageUrl) }}
                    style={styles.cardImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
                    <Ionicons name="image-outline" size={40} color="#666" />
                  </View>
                )}
              </View>
              <View style={styles.cardInfoOverlay}>
                <View style={styles.cardCategoryBadge}>
                  <Text style={styles.cardCategoryText}>{event.category}</Text>
                </View>
                <TouchableOpacity
                  accessibilityLabel="Añadir a favoritos"
                  onPress={(e) => {
                    e.stopPropagation();
                    toggleFavorite(event.id);
                  }}
                  style={styles.cardFavoriteButton}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={isFavorite(event.id) ? 'heart' : 'heart-outline'}
                    size={18}
                    color={isFavorite(event.id) ? '#ef4444' : '#fff'}
                  />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderCategorySection = (category: string, categoryEvents: Event[]) => (
    <View key={category} style={styles.categorySection}>
      <Text style={styles.categoryTitle}>{category}</Text>
      <FlatList
        data={categoryEvents}
        renderItem={({ item, index }) => renderEventCard(item, index)}
        keyExtractor={(item) => item.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryList}
        ItemSeparatorComponent={() => <View style={{ width: 12 }} />}
      />
    </View>
  );

  const renderSponsorBanner = (index: number) => {
    if (sponsorBanners.length === 0) {
      return null;
    }
    const banner = sponsorBanners[index % sponsorBanners.length];
    if (!banner?.imageUrl) {
      return null;
    }
    return (
      <TouchableOpacity
        key={`sponsor-${index}-${banner.id}`}
        style={{ marginVertical: 16, paddingHorizontal: 20 }}
        activeOpacity={0.85}
        onPress={() => {
          if (banner.linkUrl) Linking.openURL(banner.linkUrl).catch(() => {});
        }}
      >
        <RNImage
          source={{ uri: resolveImageUrl(banner.imageUrl) || banner.imageUrl }}
          style={{ width: '100%', height: 120, borderRadius: 12, backgroundColor: '#1f1f1f' }}
          resizeMode="cover"
        />
      </TouchableOpacity>
    );
  };

  if (loading) {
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
        {!showSearchInput ? (
          <>
            <TouchableOpacity
              onPress={() => {
                if (isCategoryFilter) {
                  router.push('/(tabs)');
                }
              }}
              activeOpacity={isCategoryFilter ? 0.7 : 1}
            >
              <RNImage
                source={require('../assets/sport.ev-red-letters.png')}
                style={styles.logo}
                resizeMode="contain"
              />
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.searchButton}
              onPress={() => setShowSearchInput(true)}
            >
              <Ionicons name="search" size={24} color="#fff" />
            </TouchableOpacity>
          </>
        ) : (
          <View style={styles.searchContainer}>
            <View style={styles.searchInputContainer}>
              <Ionicons name="search" size={20} color="#9ca3af" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                placeholder="Buscar eventos..."
                placeholderTextColor="#9ca3af"
                value={searchQuery}
                onChangeText={setSearchQuery}
                autoFocus
                returnKeyType="search"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity 
                  onPress={() => setSearchQuery('')}
                  style={styles.clearButton}
                >
                  <Ionicons name="close-circle" size={20} color="#9ca3af" />
                </TouchableOpacity>
              )}
            </View>
            <TouchableOpacity 
              style={styles.cancelButton}
              onPress={() => {
                setShowSearchInput(false);
                setSearchQuery('');
              }}
            >
              <Text style={styles.cancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
  
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#ef4444"
            colors={['#ef4444']}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Featured Banner Slider */}
        {featuredEvents.length > 0 && searchQuery.length < 2 && !isCategoryFilter && (
          <View style={styles.bannerContainer}>
            {featuredEvents.length === 1 ? (
              // Single banner - static
              <>
                <View pointerEvents="none" style={styles.bannerGlow} />
                {featuredEvents[0].bannerImage ? (
                  <RNImage
                    source={{ uri: resolveImageUrl(featuredEvents[0].bannerImage) }}
                    style={styles.bannerImage}
                    resizeMode="cover"
                  />
                ) : (
                  <View style={[styles.bannerImage, styles.bannerImagePlaceholder]}>
                    <Ionicons name="image-outline" size={60} color="#666" />
                  </View>
                )}
                <View style={styles.bannerOverlay} />
                <View style={styles.bannerCategoryBadge}>
                  <Text style={styles.bannerCategoryText}>{featuredEvents[0].category}</Text>
                </View>
                <View style={styles.bannerContent}>
                  <Text style={styles.bannerTitle}>{featuredEvents[0].name}</Text>
                  <View style={styles.bannerDetails}>
                    <View style={styles.bannerDetailItem}>
                      <Ionicons name="location" size={16} color="#ef4444" />
                      <Text style={styles.bannerDetailText}>{featuredEvents[0].location}</Text>
                    </View>
                    <View style={styles.bannerDetailItem}>
                      <Ionicons name="calendar" size={16} color="#ef4444" />
                      <Text style={styles.bannerDetailText}>
                        {format(new Date(featuredEvents[0].date), "d 'de' MMMM, yyyy", { locale: es })}
                      </Text>
                    </View>
                    <View style={styles.bannerDetailItem}>
                      <Ionicons name="time" size={16} color="#ef4444" />
                      <Text style={styles.bannerDetailText}>
                        {format(new Date(featuredEvents[0].date), "HH:mm", { locale: es })}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.bannerButton}
                    onPress={() => router.push(`/event/${featuredEvents[0].id}`)}
                  >
                    <Text style={styles.bannerButtonText}>Ver Evento</Text>
                    <Ionicons name="arrow-forward" size={20} color="#000" />
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              // Multiple banners - slider
              <>
                <View pointerEvents="none" style={styles.bannerGlow} />
                <FlatList
                  ref={bannerFlatListRef}
                  data={featuredEvents}
                  keyExtractor={(item) => {
                    // Usar featuredRequestId si está disponible, sino usar eventId + bannerImage para garantizar unicidad
                    return item.featuredRequestId 
                      ? `banner-${item.featuredRequestId}` 
                      : `banner-${item.id}-${item.bannerImage || 'no-image'}`;
                  }}
                  horizontal
                  pagingEnabled
                  scrollEnabled={false}
                  showsHorizontalScrollIndicator={false}
                  renderItem={({ item }) => (
                    <View style={{ width: SCREEN_WIDTH }}>
                      {item.bannerImage ? (
                        <RNImage
                          source={{ uri: resolveImageUrl(item.bannerImage) }}
                          style={styles.bannerImage}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={[styles.bannerImage, styles.bannerImagePlaceholder]}>
                          <Ionicons name="image-outline" size={60} color="#666" />
                        </View>
                      )}
                      <View style={styles.bannerOverlay} />
                      <View style={styles.bannerCategoryBadge}>
                        <Text style={styles.bannerCategoryText}>{item.category}</Text>
                      </View>
                      <View style={styles.bannerContent}>
                        <Text style={styles.bannerTitle}>{item.name}</Text>
                        <View style={styles.bannerDetails}>
                          <View style={styles.bannerDetailItem}>
                            <Ionicons name="location" size={16} color="#ef4444" />
                            <Text style={styles.bannerDetailText}>{item.location}</Text>
                          </View>
                          <View style={styles.bannerDetailItem}>
                            <Ionicons name="calendar" size={16} color="#ef4444" />
                            <Text style={styles.bannerDetailText}>
                              {format(new Date(item.date), "d 'de' MMMM, yyyy", { locale: es })}
                            </Text>
                          </View>
                          <View style={styles.bannerDetailItem}>
                            <Ionicons name="time" size={16} color="#ef4444" />
                            <Text style={styles.bannerDetailText}>
                              {format(new Date(item.date), "HH:mm", { locale: es })}
                            </Text>
                          </View>
                        </View>
                        <TouchableOpacity
                          style={styles.bannerButton}
                          onPress={() => router.push(`/event/${item.id}`)}
                        >
                          <Text style={styles.bannerButtonText}>Ver Evento</Text>
                          <Ionicons name="arrow-forward" size={20} color="#000" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                  getItemLayout={(data, index) => ({
                    length: SCREEN_WIDTH,
                    offset: SCREEN_WIDTH * index,
                    index,
                  })}
                  initialScrollIndex={0}
                  onScrollToIndexFailed={() => {}}
                />
                {/* Banner indicators */}
                <View style={styles.bannerIndicators}>
                  {featuredEvents.map((_, index) => (
                    <View
                      key={index}
                      style={[
                        styles.bannerIndicator,
                        index === currentBannerIndex && styles.bannerIndicatorActive,
                      ]}
                    />
                  ))}
                </View>
              </>
            )}
          </View>
        )}

        {/* Category Sections */}
        {categories.length === 0 ? (
          <View style={[styles.emptyContainer, searchQuery.length >= 2 && { marginTop: 200 }]}>
            <Text style={styles.emptyText}>
              {searchQuery.length >= 2 
                ? `No se encontraron eventos para "${searchQuery}"` 
                : 'No hay eventos disponibles'}
            </Text>
          </View>
        ) : (
          <View style={(searchQuery.length >= 2 || isCategoryFilter) && styles.searchResultsContainer}>
            {categories.map((category, idx) => (
              <View key={`cat-${category}`}>
                {renderCategorySection(category, groupedEvents[category])}
                {/* Insert sponsor banner after every 2 categories when multiple categories - only in home */}
                {!isCategoryFilter && categories.length > 1 && (idx % 2 === 1) && renderSponsorBanner(Math.floor(idx / 2))}
              </View>
            ))}
            {/* If only one category, show sponsor banner at bottom - only in home */}
            {!isCategoryFilter && categories.length === 1 && renderSponsorBanner(0)}
          </View>
        )}
      </ScrollView>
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
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 100,
    paddingTop: 50,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    zIndex: 100,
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
  searchButton: {
    padding: 8,
  },
  searchContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1f1f1f',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#333',
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    color: '#fff',
    fontSize: 16,
    padding: 0,
  },
  clearButton: {
    padding: 4,
  },
  cancelButton: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  cancelText: {
    color: '#ef4444',
    fontSize: 16,
    fontWeight: '600',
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
  scrollContent: {
    paddingBottom: 100,
  },
  bannerContainer: {
    width: SCREEN_WIDTH,
    height: BANNER_HEIGHT,
    position: 'relative',
    marginTop: 124,
  },
  bannerGlow: {
    ...StyleSheet.absoluteFillObject,
    borderWidth: 2,
    borderColor: '#ef4444',
    borderRadius: 12,
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 20,
    elevation: 20,
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  bannerImagePlaceholder: {
    backgroundColor: '#1f1f1f',
    justifyContent: 'center',
    alignItems: 'center',
  },
  bannerOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  bannerCategoryBadge: {
    position: 'absolute',
    top: 16,
    left: 16,
    backgroundColor: 'rgba(239, 68, 68, 0.95)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 6,
    zIndex: 2,
  },
  bannerCategoryText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  favoriteButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 20,
    padding: 8,
    zIndex: 2,
  },
  bannerContent: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 24,
  },
  bannerTitle: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 16,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  bannerDetails: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 20,
    gap: 12,
  },
  bannerDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bannerDetailText: {
    color: '#fff',
    fontSize: 14,
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  bannerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    gap: 8,
    alignSelf: 'flex-start',
  },
  bannerButtonText: {
    color: '#000',
    fontSize: 16,
    fontWeight: 'bold',
  },
  searchResultsContainer: {
    marginTop: 150,
  },
  categorySection: {
    marginTop: 32,
    marginBottom: 16,
  },
  categoryTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 12,
    paddingHorizontal: 20,
  },
  categoryList: {
    paddingHorizontal: 20,
  },
  eventCardWrapper: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
  },
  eventCardBorderWrapper: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    padding: 2,
    backgroundColor: '#ef4444',
    borderRadius: 10,
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 15,
    elevation: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eventCard: {
    width: CARD_WIDTH - 4,
    height: CARD_HEIGHT - 4,
    borderRadius: 8,
    backgroundColor: '#1f1f1f',
    overflow: 'hidden',
  },
  eventCardSelected: {
    transform: [{ scale: 1 }],
  },
  cardContentWrapper: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    borderRadius: 6,
  },
  cardContentWrapperSelected: {
    margin: 2,
    width: CARD_WIDTH - 4,
    height: CARD_HEIGHT - 4,
  },
  cardImageContainer: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
    borderRadius: 6,
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  cardImagePlaceholder: {
    backgroundColor: '#1f1f1f',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardInfoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    padding: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    zIndex: 1,
  },
  cardCategoryBadge: {
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  cardCategoryText: {
    color: '#fff',
    fontSize: 10,
    fontWeight: 'bold',
    textTransform: 'uppercase',
  },
  cardFavoriteButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 16,
    padding: 6,
  },
  cardSelectedOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 6,
  },
  cardSelectedContent: {
    alignItems: 'center',
    gap: 12,
    width: '100%',
    paddingHorizontal: 16,
  },
  cardSelectedFromLabel: {
    fontSize: 12,
    color: '#9ca3af',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  cardSelectedPriceRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100%',
    marginBottom: 8,
  },
  cardSelectedPriceLabel: {
    fontSize: 16,
    color: '#9ca3af',
  },
  cardSelectedPrice: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#ef4444',
    textShadowColor: '#ef4444',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 10,
  },
  cardActionButton: {
    backgroundColor: '#ef4444',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    width: '100%',
    alignItems: 'center',
  },
  cardActionButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
    marginTop: 100,
  },
  emptyText: {
    color: '#9ca3af',
    fontSize: 16,
  },
  bannerIndicators: {
    position: 'absolute',
    bottom: 20,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    zIndex: 3,
  },
  bannerIndicator: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
  bannerIndicatorActive: {
    backgroundColor: '#ef4444',
    width: 24,
  },
});
