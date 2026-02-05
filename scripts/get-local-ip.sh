#!/bin/bash
# Script para obtener la IP local en macOS
# Útil para configurar EXPO_PUBLIC_API_URL en desarrollo

echo "🔍 Buscando tu IP local..."

# Intentar obtener IP desde ifconfig (macOS/Linux)
IP=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1)

if [ -z "$IP" ]; then
  # Fallback: intentar desde ipconfig (macOS)
  IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null)
fi

if [ -z "$IP" ]; then
  echo "❌ No se pudo detectar tu IP local automáticamente."
  echo ""
  echo "Por favor, encuentra tu IP manualmente:"
  echo "   macOS: System Settings -> Wi-Fi -> IP Address"
  echo "   O ejecuta: ifconfig | grep 'inet ' | grep -v 127.0.0.1"
  exit 1
fi

echo "✅ IP local encontrada: $IP"
echo ""
echo "Agrega esto a tu archivo .env:"
echo "EXPO_PUBLIC_API_URL=http://$IP:3000"
echo ""

