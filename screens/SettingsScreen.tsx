import { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/hooks/useAuth';
import { apiService } from '@/services/api';

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Form states
  const [name, setName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    if (user?.name) {
      setName(user.name);
    }
  }, [user]);

  // Auto-hide message after 3 seconds
  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(null), 3000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  const handleUpdateName = async () => {
    if (!name.trim() || name.trim() === user?.name) {
      return;
    }

    if (name.trim().length < 2) {
      setMessage({ type: 'error', text: 'El nombre debe tener al menos 2 caracteres' });
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const response = await apiService.updateProfile(name.trim());
      if (response.success) {
        await refreshUser();
        setMessage({ type: 'success', text: 'Perfil actualizado correctamente' });
      }
    } catch (error: any) {
      console.error('Error actualizando nombre:', error);
      setMessage({
        type: 'error',
        text: error.response?.data?.error || 'No se pudo actualizar el nombre. Intenta nuevamente.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      setMessage({ type: 'error', text: 'Por favor completa todos los campos' });
      return;
    }

    if (newPassword.length < 6) {
      setMessage({ type: 'error', text: 'La nueva contraseña debe tener al menos 6 caracteres' });
      return;
    }

    if (newPassword !== confirmPassword) {
      setMessage({ type: 'error', text: 'Las contraseñas no coinciden' });
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const response = await apiService.changePassword(currentPassword, newPassword, confirmPassword);
      if (response.success) {
        setMessage({ type: 'success', text: 'Contraseña actualizada correctamente' });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } catch (error: any) {
      console.error('Error cambiando contraseña:', error);
      setMessage({
        type: 'error',
        text: error.response?.data?.error || 'No se pudo cambiar la contraseña. Intenta nuevamente.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      '⚠️ Eliminar cuenta',
      'Esta acción no se puede deshacer. Se eliminarán todos tus datos, entradas y relaciones. ¿Estás seguro?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar cuenta',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true);
            try {
              await apiService.deleteAccount();
              Alert.alert(
                'Cuenta eliminada',
                'Tu cuenta ha sido eliminada correctamente',
                [
                  {
                    text: 'OK',
                    onPress: () => router.replace('/(auth)/login'),
                  },
                ]
              );
            } catch (error: any) {
              console.error('Error eliminando cuenta:', error);
              Alert.alert(
                'Error',
                error.response?.data?.error || 'No se pudo eliminar la cuenta. Intenta nuevamente.'
              );
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity 
          onPress={() => router.back()} 
          style={styles.backButton}
        >
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.title}>Configuración</Text>
          <Text style={styles.subtitle}>Gestiona tu cuenta y preferencias</Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <View style={styles.content}>
        {/* Message Alert */}
        {message && (
          <View
            style={[
              styles.messageAlert,
              message.type === 'success' ? styles.messageSuccess : styles.messageError,
            ]}
          >
            <Ionicons
              name={message.type === 'success' ? 'checkmark-circle' : 'close-circle'}
              size={20}
              color={message.type === 'success' ? '#22c55e' : '#ef4444'}
            />
            <Text
              style={[
                styles.messageText,
                message.type === 'success' ? styles.messageTextSuccess : styles.messageTextError,
              ]}
            >
              {message.text}
            </Text>
          </View>
        )}

        {/* Profile Settings */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconContainer, styles.iconBlue]}>
              <Ionicons name="person" size={20} color="#60a5fa" />
            </View>
            <View style={styles.cardHeaderText}>
              <Text style={styles.cardTitle}>Perfil</Text>
              <Text style={styles.cardSubtitle}>Información personal y de contacto</Text>
            </View>
          </View>

          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nombre</Text>
              <TextInput
                style={styles.input}
                placeholder="Nombre"
                placeholderTextColor="#6b7280"
                value={name}
                onChangeText={setName}
                editable={!saving}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={[styles.input, styles.inputDisabled]}
                value={user?.email || ''}
                editable={false}
              />
              <Text style={styles.helperText}>El email no se puede modificar</Text>
            </View>

            <TouchableOpacity
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={handleUpdateName}
              disabled={saving || name.trim() === user?.name || !name.trim()}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Ionicons name="save-outline" size={18} color="#fff" />
                  <Text style={styles.saveButtonText}>
                    {saving ? 'Guardando...' : 'Guardar Cambios'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* Account Security */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconContainer, styles.iconRed]}>
              <Ionicons name="key" size={20} color="#f87171" />
            </View>
            <View style={styles.cardHeaderText}>
              <Text style={styles.cardTitle}>Seguridad de la Cuenta</Text>
              <Text style={styles.cardSubtitle}>Cambia tu contraseña</Text>
            </View>
          </View>

          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>Contraseña Actual</Text>
              <TextInput
                style={styles.input}
                placeholder="Contraseña actual"
                placeholderTextColor="#6b7280"
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry
                editable={!saving}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Nueva Contraseña</Text>
              <TextInput
                style={styles.input}
                placeholder="Nueva contraseña"
                placeholderTextColor="#6b7280"
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry
                editable={!saving}
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Confirmar Nueva Contraseña</Text>
              <TextInput
                style={styles.input}
                placeholder="Confirmar nueva contraseña"
                placeholderTextColor="#6b7280"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry
                editable={!saving}
              />
            </View>

            <TouchableOpacity
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={handleChangePassword}
              disabled={saving || !currentPassword || !newPassword || !confirmPassword}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <Ionicons name="save-outline" size={18} color="#fff" />
                  <Text style={styles.saveButtonText}>
                    {saving ? 'Cambiando...' : 'Cambiar Contraseña'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* System Info */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconContainer, styles.iconGreen]}>
              <Ionicons name="shield-checkmark" size={20} color="#4ade80" />
            </View>
            <View style={styles.cardHeaderText}>
              <Text style={styles.cardTitle}>Información del Sistema</Text>
              <Text style={styles.cardSubtitle}>Detalles de tu cuenta</Text>
            </View>
          </View>

          <View style={styles.infoList}>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Rol</Text>
              <Text style={styles.infoValue}>
                {user?.role === 'ADMIN'
                  ? 'Administrador'
                  : user?.role === 'ORGANIZER'
                  ? 'Organizador'
                  : user?.role === 'STAFF'
                  ? 'Staff'
                  : 'Usuario'}
              </Text>
            </View>
            <View style={styles.infoItem}>
              <Text style={styles.infoLabel}>Email</Text>
              <Text style={styles.infoValue}>{user?.email || 'N/A'}</Text>
            </View>
            <View style={[styles.infoItem, styles.infoItemLast]}>
              <Text style={styles.infoLabel}>ID de Usuario</Text>
              <Text style={[styles.infoValue, styles.infoValueMono]}>{user?.id || 'N/A'}</Text>
            </View>
          </View>
        </View>

        {/* Danger Zone */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.iconContainer, styles.iconRed]}>
              <Ionicons name="warning" size={20} color="#f87171" />
            </View>
            <View style={styles.cardHeaderText}>
              <Text style={styles.cardTitle}>Zona de Peligro</Text>
              <Text style={styles.cardSubtitle}>Acciones irreversibles</Text>
            </View>
          </View>

          <TouchableOpacity 
            style={[styles.dangerButton, deleting && styles.dangerButtonDisabled]}
            onPress={handleDeleteAccount}
            disabled={deleting}
          >
            {deleting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="trash-outline" size={24} color="#fff" />
                <Text style={styles.dangerButtonText}>Eliminar cuenta</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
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
    paddingVertical: 16,
    backgroundColor: '#000',
    borderBottomWidth: 1,
    borderBottomColor: '#1f1f1f',
  },
  backButton: {
    padding: 8,
  },
  headerContent: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#9ca3af',
  },
  content: {
    padding: 20,
    gap: 24,
  },
  messageAlert: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
  },
  messageSuccess: {
    backgroundColor: 'rgba(34, 197, 94, 0.2)',
    borderColor: 'rgba(34, 197, 94, 0.5)',
  },
  messageError: {
    backgroundColor: 'rgba(239, 68, 68, 0.2)',
    borderColor: 'rgba(239, 68, 68, 0.5)',
  },
  messageText: {
    flex: 1,
    fontSize: 14,
  },
  messageTextSuccess: {
    color: '#22c55e',
  },
  messageTextError: {
    color: '#ef4444',
  },
  card: {
    backgroundColor: '#27272a',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    gap: 12,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBlue: {
    backgroundColor: 'rgba(96, 165, 250, 0.2)',
  },
  iconRed: {
    backgroundColor: 'rgba(248, 113, 113, 0.2)',
  },
  iconGreen: {
    backgroundColor: 'rgba(74, 222, 128, 0.2)',
  },
  cardHeaderText: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 13,
    color: '#9ca3af',
  },
  form: {
    gap: 16,
  },
  inputGroup: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#d1d5db',
  },
  input: {
    backgroundColor: '#18181b',
    borderRadius: 12,
    padding: 16,
    color: '#fff',
    fontSize: 16,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  inputDisabled: {
    opacity: 0.6,
  },
  helperText: {
    fontSize: 12,
    color: '#6b7280',
    marginTop: 4,
  },
  saveButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ef4444',
    borderRadius: 12,
    padding: 16,
    gap: 8,
    marginTop: 8,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  infoList: {
    gap: 0,
  },
  infoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#3f3f46',
  },
  infoItemLast: {
    borderBottomWidth: 0,
  },
  infoLabel: {
    fontSize: 14,
    color: '#9ca3af',
  },
  infoValue: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '500',
  },
  infoValueMono: {
    fontFamily: 'monospace',
    fontSize: 12,
  },
  dangerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ef4444',
    padding: 16,
    borderRadius: 12,
    gap: 8,
  },
  dangerButtonDisabled: {
    opacity: 0.6,
  },
  dangerButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
