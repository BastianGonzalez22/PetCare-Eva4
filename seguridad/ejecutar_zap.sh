#!/usr/bin/env bash
# DAST con OWASP ZAP (Baseline = exploración + análisis PASIVO, no ataca la aplicación).
# Ejecutar SOLO contra su propia aplicación desplegada (entorno autorizado).
#
# Uso:
#   ./seguridad/ejecutar_zap.sh http://IP_PUBLICA_EC2_FRONTEND            # frontend React
#   ./seguridad/ejecutar_zap.sh https://abc.execute-api.us-east-1.amazonaws.com/prod/api/health/   # API
# Genera seguridad/reportes/zap_<fecha>.html (abrir en el navegador y capturar).
set -uo pipefail
OBJETIVO="${1:?Indique la URL objetivo}"
mkdir -p seguridad/reportes
FECHA=$(date +%Y%m%d-%H%M)
docker run --rm -v "$(pwd)/seguridad/reportes:/zap/wrk:rw" -t ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t "$OBJETIVO" -r "zap_${FECHA}.html" -J "zap_${FECHA}.json" -I
# -I: no falla el script si hay advertencias (se analizan en el informe)
echo "Reporte: seguridad/reportes/zap_${FECHA}.html"
