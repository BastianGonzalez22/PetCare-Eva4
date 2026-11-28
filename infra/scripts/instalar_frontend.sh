#!/usr/bin/env bash
# Instalación de la EC2 FRONTEND (Ubuntu Server 24.04 LTS).
#   sudo API_URL=https://abc123.execute-api.us-east-1.amazonaws.com/prod BUCKET=mi-bucket BACKEND_URL=http://IP_EC2_BACKEND bash infra/scripts/instalar_frontend.sh
# El build (frontend/dist) ya viene compilado en el repositorio. Para recompilar:
#   cd frontend && npm install && npm run build
set -euo pipefail
: "${API_URL:?Defina API_URL con la URL de la etapa de API Gateway}"
: "${BUCKET:?Defina BUCKET con el nombre del bucket S3}"
REPO="$(cd "$(dirname "$0")/../.." && pwd)"
API_HOST="$(echo "$API_URL" | sed -E 's#https?://([^/]+).*#\1#')"

apt-get update -y && apt-get install -y nginx rsync curl
mkdir -p /srv/petcare/frontend
rsync -a --delete "$REPO/frontend/dist/" /srv/petcare/frontend/dist/
# BACKEND_URL (opcional): dirección directa de la EC2 backend para los botones Django Admin y API Docs
cat > /srv/petcare/frontend/dist/config.js <<CFG
window.PETCARE_CONFIG = { API_URL: '${API_URL%/}', BACKEND_URL: '${BACKEND_URL:-${API_URL%/}}' };
CFG

sed -e "s#API_GATEWAY_HOST#${API_HOST}#g" -e "s#BUCKET#${BUCKET}#g" \
  "$REPO/infra/nginx/petcare-frontend.conf" > /etc/nginx/sites-available/petcare-frontend
ln -sf /etc/nginx/sites-available/petcare-frontend /etc/nginx/sites-enabled/petcare-frontend
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl enable --now nginx && systemctl reload nginx
echo "Frontend listo en http://$(curl -s http://checkip.amazonaws.com)"
