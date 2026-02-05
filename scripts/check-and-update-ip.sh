#!/bin/bash

# Script para verificar y actualizar automáticamente la IP en .env
# Detecta si la IP cambió y actualiza el archivo .env

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$MOBILE_DIR/.env"

# Obtener IP actual
CURRENT_IP=$(ifconfig | grep "inet " | grep -v 127.0.0.1 | awk '{print $2}' | head -1)

if [ -z "$CURRENT_IP" ]; then
  echo "❌ No se pudo detectar la IP local"
  exit 1
fi

echo "📍 IP actual detectada: $CURRENT_IP"

# Verificar si existe .env
if [ ! -f "$ENV_FILE" ]; then
  echo "⚠️  Archivo .env no encontrado. Creando uno nuevo..."
  cat > "$ENV_FILE" << EOF
EXPO_PUBLIC_API_URL=http://${CURRENT_IP}:3000
EXPO_PUBLIC_WEB_URL=http://${CURRENT_IP}:3005
EXPO_PUBLIC_APP_ENV=development
EOF
  echo "✅ Archivo .env creado con IP: $CURRENT_IP"
  exit 0
fi

# Leer IP actual del .env
ENV_API_URL=$(grep "^EXPO_PUBLIC_API_URL=" "$ENV_FILE" | cut -d'=' -f2 | tr -d '"' | tr -d "'")
ENV_IP=$(echo "$ENV_API_URL" | sed -E 's|http://([^:]+):.*|\1|')

if [ -z "$ENV_IP" ]; then
  echo "⚠️  No se pudo leer la IP del archivo .env"
  exit 1
fi

echo "📝 IP en .env: $ENV_IP"

# Comparar IPs
if [ "$CURRENT_IP" != "$ENV_IP" ]; then
  echo "🔄 IP cambió de $ENV_IP a $CURRENT_IP"
  echo "📝 Actualizando .env..."
  
  # Actualizar API_URL
  if [[ "$OSTYPE" == "darwin"* ]]; then
    # macOS
    sed -i '' "s|EXPO_PUBLIC_API_URL=.*|EXPO_PUBLIC_API_URL=http://${CURRENT_IP}:3000|" "$ENV_FILE"
    sed -i '' "s|EXPO_PUBLIC_WEB_URL=.*|EXPO_PUBLIC_WEB_URL=http://${CURRENT_IP}:3005|" "$ENV_FILE"
  else
    # Linux
    sed -i "s|EXPO_PUBLIC_API_URL=.*|EXPO_PUBLIC_API_URL=http://${CURRENT_IP}:3000|" "$ENV_FILE"
    sed -i "s|EXPO_PUBLIC_WEB_URL=.*|EXPO_PUBLIC_WEB_URL=http://${CURRENT_IP}:3005|" "$ENV_FILE"
  fi
  
  echo "✅ .env actualizado con nueva IP: $CURRENT_IP"
  echo ""
  echo "⚠️  IMPORTANTE: Reinicia Expo para aplicar los cambios:"
  echo "   1. Presiona Ctrl+C en la terminal de Expo"
  echo "   2. Ejecuta: npm start -- --clear"
else
  echo "✅ IP coincide. No se necesitan cambios."
fi

