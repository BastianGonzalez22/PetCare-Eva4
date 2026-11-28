#!/usr/bin/env bash
# SAST con SonarQube Community en Docker (en su PC o en una EC2 t3.medium o superior).
# 1) Levantar el servidor (primera vez tarda ~2 min). Usuario/clave inicial: admin/admin (pedirá cambiarla).
#      docker run -d --name sonarqube -p 9000:9000 sonarqube:community
# 2) En http://localhost:9000 -> Create project manually -> clave petcare-eva4 -> Locally -> generar token.
# 3) Ejecutar este script desde la raíz del repositorio:
#      SONAR_TOKEN=xxxxx ./seguridad/ejecutar_sonarqube.sh
set -euo pipefail
: "${SONAR_TOKEN:?Defina SONAR_TOKEN con el token generado en SonarQube}"
SONAR_HOST="${SONAR_HOST:-http://host.docker.internal:9000}"
docker run --rm \
  --add-host=host.docker.internal:host-gateway \
  -e SONAR_HOST_URL="$SONAR_HOST" \
  -e SONAR_TOKEN="$SONAR_TOKEN" \
  -v "$(pwd):/usr/src" \
  sonarsource/sonar-scanner-cli \
  -Dproject.settings=seguridad/sonar-project.properties
echo "Listo. Revise los resultados en ${SONAR_HOST/host.docker.internal/localhost}/dashboard?id=petcare-eva4"
