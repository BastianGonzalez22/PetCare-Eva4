#!/usr/bin/env bash
# Sube los recursos estáticos (imágenes, fuentes, PDF, CSS) a la carpeta publico/ del bucket S3,
# cifrados con SSE-S3. El bucket sigue privado: la app los entrega con URL prefirmadas (/api/recursos/).
#   BUCKET=petcare-recursos-tunombre bash infra/scripts/subir_estaticos_s3.sh carpeta_con_recursos/
set -euo pipefail
: "${BUCKET:?Defina BUCKET}"
ORIGEN="${1:-frontend/dist/assets}"
aws s3 sync "$ORIGEN" "s3://${BUCKET}/publico/" --sse AES256 \
  --exclude "*" --include "*.png" --include "*.jpg" --include "*.svg" --include "*.webp" \
  --include "*.woff" --include "*.woff2" --include "*.ttf" --include "*.pdf" --include "*.css"
aws s3 ls "s3://${BUCKET}/publico/" --human-readable
