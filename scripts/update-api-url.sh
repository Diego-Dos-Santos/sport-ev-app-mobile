#!/bin/bash

# Script para actualizar automáticamente la IP de la API en el archivo .env
# Uso: ./scripts/update-api-url.sh

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MOBILE_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
ENV_FILE="$MOBILE_DIR/.env"

# Obtener la IP actual
echo "🔍 Obteniendo IP actual..."
IP=$(ipconfig getifaddr en0 2>/dev/null || ipconfig getifaddr en1 2>/dev/null || echo "")

if [ -z "$IP" ]; then
  echo "❌ No se pudo obtener la IP. Verifica tu conexión de red."
  exit 1
fi

echo "✅ IP encontrada: $IP"

# Verificar que el archivo .env existe
if [ ! -f "$ENV_FILE" ]; then
  echo "📝 Creando archivo .env..."
  cat > "$ENV_FILE" << EOF
# API Configuration
EXPO_PUBLIC_API_URL=http://${IP}:3000

# Web Admin URL (for serving images)
EXPO_PUBLIC_WEB_URL=http://${IP}:3005
EOF
else
  echo "📝 Actualizando archivo .env..."
  
  # Backup del archivo original
  cp "$ENV_FILE" "$ENV_FILE.backup"
  
  # Actualizar o agregar EXPO_PUBLIC_API_URL
  if grep -q "^EXPO_PUBLIC_API_URL=" "$ENV_FILE"; then
    # Actualizar línea existente
    if [[ "$OSTYPE" == "darwin"* ]]; then
      # macOS
      sed -i '' "s|^EXPO_PUBLIC_API_URL=.*|EXPO_PUBLIC_API_URL=http://${IP}:3000|" "$ENV_FILE"
    else
      # Linux
      sed -i "s|^EXPO_PUBLIC_API_URL=.*|EXPO_PUBLIC_API_URL=http://${IP}:3000|" "$ENV_FILE"
    fi
  else
    # Agregar nueva línea
    echo "EXPO_PUBLIC_API_URL=http://${IP}:3000" >> "$ENV_FILE"
  fi
  
  # Actualizar o agregar EXPO_PUBLIC_WEB_URL
  if grep -q "^EXPO_PUBLIC_WEB_URL=" "$ENV_FILE"; then
    # Actualizar línea existente
    if [[ "$OSTYPE" == "darwin"* ]]; then
      # macOS
      sed -i '' "s|^EXPO_PUBLIC_WEB_URL=.*|EXPO_PUBLIC_WEB_URL=http://${IP}:3005|" "$ENV_FILE"
    else
      # Linux
      sed -i "s|^EXPO_PUBLIC_WEB_URL=.*|EXPO_PUBLIC_WEB_URL=http://${IP}:3005|" "$ENV_FILE"
    fi
  else
    # Agregar nueva línea
    echo "EXPO_PUBLIC_WEB_URL=http://${IP}:3005" >> "$ENV_FILE"
  fi
fi

echo ""
echo "✅ Archivo .env actualizado exitosamente!"
echo ""
echo "📋 Contenido actualizado:"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
cat "$ENV_FILE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "💡 Recuerda reiniciar Expo para aplicar los cambios:"
echo "   npm start -- --clear"
echo ""

