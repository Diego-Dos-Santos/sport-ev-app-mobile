import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { apiService } from '@/services/api';
import { useAuth } from '@/hooks/useAuth';

interface ValidationResult {
  valid: boolean;
  message: string;
  ticket?: {
    id: string;
    eventName: string;
    userName: string;
    ticketType?: string;
    ticketTypes?: Array<{ name: string; quantity: number }>;
    quantity?: number;
    createdAt: string;
  };
}

export default function ValidateQRScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [validating, setValidating] = useState(false);
  const [result, setResult] = useState<ValidationResult | null>(null);
  const [fadeAnim] = useState(new Animated.Value(0));
  const [eventName, setEventName] = useState<string | null>(null);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, isAuthenticated } = useAuth();
  const { eventId } = useLocalSearchParams<{ eventId?: string }>();

  useEffect(() => {
    // Verificar que el usuario tenga permisos (ADMIN, ORGANIZER o STAFF)
    if (!isAuthenticated) {
      Alert.alert(
        'Acceso Restringido',
        'Debes iniciar sesión para acceder al validador de tickets',
        [{ text: 'OK', onPress: () => router.replace('/(auth)/login') }]
      );
      return;
    }

    if (user && user.role !== 'ADMIN' && user.role !== 'ORGANIZER' && user.role !== 'STAFF') {
      Alert.alert(
        'Acceso Restringido',
        'Solo personal autorizado (ADMIN, ORGANIZER o STAFF) puede validar tickets',
        [{ text: 'OK', onPress: () => router.replace('/(tabs)') }]
      );
      return;
    }

    // Si hay eventId, cargar el nombre del evento
    if (eventId && user?.role === 'STAFF') {
      loadEventName(eventId);
    }
  }, [isAuthenticated, user, eventId]);

  const loadEventName = async (id: string) => {
    try {
      const response = await apiService.getEvent(id);
      if (response.event) {
        setEventName(response.event.name);
      }
    } catch (error) {
      console.error('Error loading event name:', error);
      // No es crítico, continuar sin el nombre
    }
  };

  useEffect(() => {
    // Animación para el resultado
    if (result) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }).start();
    } else {
      fadeAnim.setValue(0);
    }
  }, [result]);

  const handleBarCodeScanned = async ({ data }: { data: string; type: string }) => {
    if (scanned || validating) return;

    setScanned(true);
    setValidating(true);
    setResult(null);

    try {
      const response = await apiService.validateTicket(data);
      setResult(response as ValidationResult);
    } catch (error: any) {
      console.error('Error validating ticket:', error);
      const errorMessage = error.response?.data?.message || 'Error al validar el ticket';
      setResult({
        valid: false,
        message: errorMessage,
      });
    } finally {
      setValidating(false);
    }
  };

  const resetScanner = () => {
    setScanned(false);
    setResult(null);
    setValidating(false);
  };

  if (!permission) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#ef4444" />
          <Text style={styles.loadingText}>Solicitando permisos de cámara...</Text>
        </View>
      </View>
    );
  }

  const handleGoBack = () => {
    // Navegar directamente al perfil usando replace para evitar loops
    router.replace('/(tabs)/profile');
  };

  if (!permission.granted) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleGoBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>
              {eventName ? `Validar: ${eventName}` : 'Validar Ticket'}
            </Text>
            {eventName && (
              <Text style={styles.subtitle}>Escanea el código QR del ticket</Text>
            )}
          </View>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.centerContainer}>
          <Ionicons name="camera-outline" size={64} color="#ef4444" />
          <Text style={styles.errorText}>Se necesita acceso a la cámara</Text>
          <Text style={styles.errorSubtext}>
            Por favor, permite el acceso a la cámara en la configuración de la app
          </Text>
          <TouchableOpacity
            style={styles.button}
            onPress={requestPermission}
          >
            <Text style={styles.buttonText}>Solicitar Permisos</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={handleGoBack} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </TouchableOpacity>
          <View style={styles.titleContainer}>
            <Text style={styles.title}>
              {eventName ? `Validar: ${eventName}` : 'Validar Ticket'}
            </Text>
            {eventName && (
              <Text style={styles.subtitle}>Escanea el código QR del ticket</Text>
            )}
          </View>
          <View style={{ width: 40 }} />
        </View>

      <View style={styles.scannerContainer}>
        <CameraView
          style={StyleSheet.absoluteFillObject}
          facing="back"
          onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
          barcodeScannerSettings={{
            barcodeTypes: ['qr'],
          }}
        />
        
        {/* Overlay con marco para escanear */}
        <View style={styles.overlay}>
          <View style={styles.overlayTop} />
          <View style={styles.overlayMiddle}>
            <View style={styles.overlaySide} />
            <View style={styles.scanArea}>
              <View style={[styles.corner, styles.topLeft]} />
              <View style={[styles.corner, styles.topRight]} />
              <View style={[styles.corner, styles.bottomLeft]} />
              <View style={[styles.corner, styles.bottomRight]} />
            </View>
            <View style={styles.overlaySide} />
          </View>
          <View style={styles.overlayBottom} />
        </View>

        {/* Indicador de escaneo */}
        {!scanned && !validating && (
          <View style={styles.scanIndicator}>
            <Text style={styles.scanText}>Escanea el código QR del ticket</Text>
          </View>
        )}

        {/* Loading durante validación */}
        {validating && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color="#ef4444" />
            <Text style={styles.loadingText}>Validando...</Text>
          </View>
        )}
      </View>

      {/* Resultado de la validación */}
      {result && (
        <Animated.View style={[styles.resultContainer, { opacity: fadeAnim }]}>
          <View
            style={[
              styles.resultCard,
              result.valid ? styles.resultCardValid : styles.resultCardInvalid,
            ]}
          >
            <Ionicons
              name={result.valid ? 'checkmark-circle' : 'close-circle'}
              size={64}
              color={result.valid ? '#22c55e' : '#ef4444'}
            />
            <Text
              style={[
                styles.resultMessage,
                result.valid ? styles.resultMessageValid : styles.resultMessageInvalid,
              ]}
            >
              {result.message}
            </Text>

            {result.valid && result.ticket && (
              <View style={styles.ticketInfo}>
                <View style={styles.infoRow}>
                  <Ionicons name="calendar" size={16} color="#9ca3af" />
                  <Text style={styles.infoText}>{result.ticket.eventName}</Text>
                </View>
                <View style={styles.infoRow}>
                  <Ionicons name="person" size={16} color="#9ca3af" />
                  <Text style={styles.infoText}>{result.ticket.userName}</Text>
                </View>
                {/* Mostrar todos los tipos de tickets si están disponibles */}
                {result.ticket.ticketTypes && result.ticket.ticketTypes.length > 0 ? (
                  result.ticket.ticketTypes.map((tt, index) => (
                    <View key={index} style={styles.infoRow}>
                      <Ionicons name="ticket" size={16} color="#9ca3af" />
                      <Text style={styles.infoText}>
                        {tt.quantity} {tt.quantity === 1 ? 'entrada' : 'entradas'} {tt.name}
                      </Text>
                    </View>
                  ))
                ) : result.ticket.ticketType ? (
                  <View style={styles.infoRow}>
                    <Ionicons name="ticket" size={16} color="#9ca3af" />
                    <Text style={styles.infoText}>{result.ticket.ticketType}</Text>
                  </View>
                ) : null}
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.button,
                result.valid ? styles.buttonSuccess : styles.buttonError,
              ]}
              onPress={resetScanner}
            >
              <Text style={styles.buttonText}>Escanear Otro</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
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
  titleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12,
    color: '#9ca3af',
    marginTop: 2,
    textAlign: 'center',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  scannerContainer: {
    flex: 1,
    position: 'relative',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
  },
  overlayTop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    width: '100%',
  },
  overlayMiddle: {
    flexDirection: 'row',
    width: '100%',
  },
  overlaySide: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  overlayBottom: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    width: '100%',
  },
  scanArea: {
    width: 250,
    height: 250,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderColor: '#ef4444',
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 3,
    borderLeftWidth: 3,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: 3,
    borderRightWidth: 3,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 3,
    borderRightWidth: 3,
  },
  scanIndicator: {
    position: 'absolute',
    bottom: 100,
    alignSelf: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  scanText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#fff',
    marginTop: 16,
    fontSize: 16,
  },
  resultContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  resultCard: {
    alignItems: 'center',
    padding: 20,
  },
  resultCardValid: {
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderRadius: 12,
  },
  resultCardInvalid: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 12,
  },
  resultMessage: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 16,
    textAlign: 'center',
  },
  resultMessageValid: {
    color: '#22c55e',
  },
  resultMessageInvalid: {
    color: '#ef4444',
  },
  ticketInfo: {
    width: '100%',
    marginTop: 20,
    padding: 16,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    borderRadius: 8,
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  infoText: {
    color: '#fff',
    fontSize: 14,
  },
  button: {
    marginTop: 20,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 8,
    backgroundColor: '#ef4444',
  },
  buttonSuccess: {
    backgroundColor: '#22c55e',
  },
  buttonError: {
    backgroundColor: '#ef4444',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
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
});

