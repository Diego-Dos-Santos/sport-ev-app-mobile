import { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, Image as RNImage, ActivityIndicator, Dimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useFavorites } from '../../contexts/FavoritesContext';
import { apiService } from '@/services/api';
import { Event } from '@sport-ev/types';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { resolveImageUrl } from '@/constants/env';

const SCREEN_WIDTH = Dimensions.get('window').width;
const H_PADDING = 16;
const GAP = 12;
const CARD_WIDTH = (SCREEN_WIDTH - H_PADDING * 2 - GAP) / 2;
const CARD_HEIGHT = CARD_WIDTH * 1.4;

export default function FavoritesScreen() {
  const { favoriteIds, removeFavorite } = useFavorites();
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    (async () => {
      try {
        const data = await apiService.getEvents();
        setEvents(data.events || []);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const favorites = useMemo(() => {
    if (!events || !Array.isArray(events)) {
      return [];
    }
    return events.filter(e => favoriteIds.has(e.id));
  }, [events, favoriteIds]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#ef4444" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Favoritos</Text>
        <View style={{ width: 40 }} />
      </View>
      {favorites.length === 0 ? (
        <View style={styles.empty}> 
          <Ionicons name="heart-outline" size={48} color="#9ca3af" />
          <Text style={styles.emptyText}>Aún no tienes eventos favoritos</Text>
        </View>
      ) : (
        <FlatList
          data={favorites}
          keyExtractor={(item) => item.id}
          numColumns={2}
          contentContainerStyle={{ paddingHorizontal: H_PADDING, paddingBottom: 24, paddingTop: 10 }}
          columnWrapperStyle={{ gap: GAP, marginBottom: GAP }}
          renderItem={({ item }) => {
            const isSelected = selectedId === item.id;
            return (
              <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => setSelectedId(isSelected ? null : item.id)}
                style={[styles.card, isSelected && styles.cardSelected]}
              >
                {item.imageUrl ? (
                  <RNImage source={{ uri: resolveImageUrl(item.imageUrl) }} style={styles.cardImage} resizeMode="cover" />
                ) : (
                  <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
                    <Ionicons name="image-outline" size={40} color="#666" />
                  </View>
                )}

                {/* Top overlay: category badge + heart */}
                {!isSelected && (
                  <View style={styles.cardInfoOverlay}>
                    <View style={styles.cardCategoryBadge}>
                      <Text style={styles.cardCategoryText}>{item.category}</Text>
                    </View>
                    <TouchableOpacity
                      accessibilityLabel="Quitar de favoritos"
                      onPress={(e) => { e.stopPropagation(); removeFavorite(item.id); }}
                      style={styles.cardFavoriteButton}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="heart" size={18} color="#ef4444" />
                    </TouchableOpacity>
                  </View>
                )}

                {/* Tap overlay with actions */}
                {isSelected && (
                  <View style={styles.cardSelectedOverlay}>
                    <View style={styles.cardSelectedContent}>
                      <Text style={styles.cardSelectedTitle} numberOfLines={2}>{item.name}</Text>
                      <View style={styles.cardSelectedMeta}>
                        <Ionicons name="calendar" size={14} color="#ef4444" />
                        <Text style={styles.cardSelectedMetaText}>
                          {format(new Date(item.date), "d 'de' MMMM, yyyy", { locale: es })}
                        </Text>
                      </View>
                      <View style={styles.cardActionsRow}>
                        <TouchableOpacity
                          style={styles.primaryButton}
                          onPress={() => router.push(`/event/${item.id}`)}
                        >
                          <Text style={styles.primaryButtonText}>Ver Detalles</Text>
                          <Ionicons name="arrow-forward" size={18} color="#000" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.dangerButton}
                          onPress={() => removeFavorite(item.id)}
                        >
                          <Ionicons name="heart-dislike" size={16} color="#fff" />
                          <Text style={styles.dangerButtonText}> Quitar</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                )}
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 60,
    paddingBottom: 16,
    backgroundColor: '#000',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
  },
  empty: {
    alignItems: 'center',
    marginTop: 60,
  },
  emptyText: {
    color: '#9ca3af',
    marginTop: 8,
    fontSize: 16,
  },

  // Card grid styles
  card: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#1f1f1f',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  cardSelected: {
    borderColor: '#ef4444',
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 15,
    elevation: 10,
    transform: [{ scale: 1.03 }],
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
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardSelectedContent: {
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
  },
  cardSelectedTitle: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  cardSelectedMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardSelectedMetaText: {
    color: '#d1d5db',
    fontSize: 12,
  },
  cardActionsRow: {
    width: '100%',
    gap: 8,
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
  },
  primaryButtonText: {
    color: '#000',
    fontSize: 14,
    fontWeight: 'bold',
  },
  dangerButton: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ef4444',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
  },
  dangerButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
});


