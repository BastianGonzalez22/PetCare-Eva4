#!/usr/bin/env bash
# Instalación de la EC2 BACKEND (Ubuntu Server 24.04 LTS, Python 3.12).
# Ejecutar como ubuntu desde la carpeta del repositorio clonado:
#   sudo bash infra/scripts/instalar_backend.sh
# Antes: crear /etc/petcare/petcare.env a partir de backend/.env.example (ver docs/GUIA_AWS.md).
set -euo pipefail
REPO="$(cd "$(dirname "$0")/../.." && pwd)"

apt-get update -y
apt-get install -y python3-venv python3-pip nginx postgresql-client curl rsync

id petcare &>/dev/null || useradd --system --home /srv/petcare --shell /usr/sbin/nologin petcare
mkdir -p /srv/petcare /var/log/petcare /etc/petcare
rsync -a --delete --exclude '.git' --exclude 'frontend/node_modules' "$REPO/" /srv/petcare/
python3 -m venv /srv/petcare/venv
/srv/petcare/venv/bin/pip install --upgrade pip
/srv/petcare/venv/bin/pip install -r /srv/petcare/backend/requirements.txt

# Certificado de la CA de Amazon RDS para TLS con sslmode=verify-full
curl -fsSL https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem -o /etc/petcare/global-bundle.pem

test -f /etc/petcare/petcare.env || { echo "Falta /etc/petcare/petcare.env"; exit 1; }
chown root:petcare /etc/petcare/petcare.env && chmod 640 /etc/petcare/petcare.env
chown -R petcare:petcare /srv/petcare /var/log/petcare

cd /srv/petcare/backend
sudo -u petcare bash -c 'set -a; source /etc/petcare/petcare.env; set +a; \
  /srv/petcare/venv/bin/python manage.py migrate --noinput && \
  /srv/petcare/venv/bin/python manage.py collectstatic --noinput && \
  /srv/petcare/venv/bin/python manage.py crear_roles && \
  /srv/petcare/venv/bin/python manage.py check --deploy || true'

cp /srv/petcare/infra/systemd/petcare.service /etc/systemd/system/petcare.service
systemctl daemon-reload && systemctl enable --now petcare && systemctl restart petcare

cp /srv/petcare/infra/nginx/petcare-backend.conf /etc/nginx/sites-available/petcare-backend
ln -sf /etc/nginx/sites-available/petcare-backend /etc/nginx/sites-enabled/petcare-backend
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl enable --now nginx && systemctl reload nginx

# Agente de CloudWatch (memoria, disco y logs)
if ! command -v /opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl &>/dev/null; then
  curl -fsSL https://s3.amazonaws.com/amazoncloudwatch-agent/ubuntu/amd64/latest/amazon-cloudwatch-agent.deb -o /tmp/cwagent.deb
  dpkg -i /tmp/cwagent.deb
fi
/opt/aws/amazon-cloudwatch-agent/bin/amazon-cloudwatch-agent-ctl -a fetch-config -m ec2 -s \
  -c file:/srv/petcare/infra/cloudwatch/amazon-cloudwatch-agent.json

echo "Backend listo. Pruebe: curl http://localhost/api/health/"
