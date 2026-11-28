# Guía de despliegue AWS paso a paso (Evaluación 4)

Orden recomendado. Cada paso indica la **evidencia** (E01…E41) que debes capturar; sirven para numerar tus capturas.
Región: `us-east-1` (AWS Academy Learner Lab). En Learner Lab no se pueden crear roles IAM: usa **LabInstanceProfile** para las EC2 y **LabRole** para Lambda.

> Regla de oro para las capturas: cada captura debe mostrar **la configuración o el resultado**, no solo el nombre del servicio. Incluye la fecha/hora de la barra de tareas o el reloj de la consola cuando puedas.

---

## 0. Grupos de seguridad (Security Groups)

Crea tres grupos en la VPC por defecto:

| Grupo | Entrada | Para qué |
|---|---|---|
| `sg-frontend` | TCP 80 desde `0.0.0.0/0`; TCP 22 desde **Mi IP** | Nginx con el build de React |
| `sg-backend` | TCP 80 desde `0.0.0.0/0` (API Gateway no tiene IP fija); TCP 22 desde **Mi IP** | Nginx + gunicorn + Django |
| `sg-rds` | TCP 5432 **solo desde `sg-backend`** (origen = el grupo, no una IP) | PostgreSQL |

El puerto 80 del backend queda abierto porque API Gateway no tiene IP fija, pero el **middleware `OrigenApiGatewayMiddleware`** rechaza con 403 cualquier llamada a `/api/` que no traiga el secreto `X-Origin-Verify` que solo API Gateway conoce. Así no se puede saltar el rate limit llamando directo a la EC2.

---

## 1. Amazon RDS PostgreSQL (Actividad 5)

1. RDS → **Create database** → Standard create → **PostgreSQL 16 o 17**.
2. Template: **Free tier** (o Dev/Test). Identificador: `petcare-db`. Usuario maestro: `postgres`, contraseña fuerte (o *Manage master credentials in AWS Secrets Manager* si el laboratorio lo permite).
3. Instancia `db.t3.micro`, 20 GB gp3.
4. Connectivity: **Public access = No**. VPC security group: **sg-rds** (quita el `default`).
5. Additional configuration: Initial database name `petcare_db`.
6. **Backup**: Enable automated backups, retention **7 días**, ventana de respaldo, p. ej. `07:00-07:30 UTC`.
7. **Encryption: Enable encryption** (llave `aws/rds`). ⚠️ Esto solo se puede elegir **al crear** la instancia. Si tu RDS de la Eva 3 se creó sin cifrar, hay que hacer snapshot → *Copy snapshot* con cifrado → *Restore* (o crear una nueva).
8. Create.

**Usuario de aplicación con mínimo privilegio** (desde la EC2 backend, que es la única que llega al 5432):

```bash
psql "host=ENDPOINT_RDS port=5432 dbname=petcare_db user=postgres sslmode=require"
```
```sql
CREATE ROLE petcare_app LOGIN PASSWORD 'OtraClaveLargaYAleatoria';
GRANT petcare_app TO postgres;               -- necesario en RDS para cambiar el dueño
ALTER DATABASE petcare_db OWNER TO petcare_app;
\c petcare_db
ALTER SCHEMA public OWNER TO petcare_app;
```

Comprobar TLS (PostgreSQL 15+ trae `rds.force_ssl = 1` por defecto):

```sql
SHOW rds.force_ssl;                                         -- 1 = TLS obligatorio
SELECT ssl, version, cipher FROM pg_stat_ssl WHERE pid = pg_backend_pid();
```
Y una conexión **sin** TLS debe ser rechazada:
```bash
psql "host=ENDPOINT_RDS dbname=petcare_db user=petcare_app sslmode=disable"   # -> error "no pg_hba.conf entry ... no encryption"
```

📸 **E11** RDS → pestaña *Connectivity & security* (endpoint, Publicly accessible = No, grupo sg-rds).
📸 **E26** pestaña *Configuration*: **Encryption Enabled** + KMS key.
📸 **E27** reglas de entrada de `sg-rds` (5432 solo desde sg-backend).
📸 **E28** salida de `SHOW rds.force_ssl`, `pg_stat_ssl` y el rechazo con `sslmode=disable`.

---

## 2. Amazon S3 (Actividad 6)

1. S3 → Create bucket `petcare-recursos-TUNOMBRE` (us-east-1).
2. **Block all public access: ON** (las 4 casillas).
3. **Bucket Versioning: Enable**.
4. **Default encryption: SSE-S3** (o SSE-KMS con `aws/s3`). Bucket Key: Enable.
5. Permissions → Bucket policy: pega `infra/s3/politica_bucket.json` reemplazando `NOMBRE_BUCKET` (rechaza cualquier acceso sin HTTPS).
6. Permissions → CORS: pega `infra/s3/cors_bucket.json` con la IP del frontend.
7. Crea la carpeta `publico/` y sube `logo.png` y un PDF (p. ej. `guia-cuidados.pdf`). Estos se ven en el inicio del frontend con URL prefirmada.

Prueba de control de acceso:
```bash
curl -I https://BUCKET.s3.amazonaws.com/publico/logo.png        # 403 AccessDenied (bucket privado)
# La URL que entrega /api/recursos/ (con X-Amz-Signature) sí funciona durante 15 min
```

📸 **E12** objetos del bucket (`publico/` y `media/fichas/...` después de subir un adjunto).
📸 **E29** *Properties → Default encryption*.
📸 **E30** *Permissions*: Block Public Access ON + bucket policy.
📸 **E31** `curl` directo = 403 y URL prefirmada = descarga OK (o el PDF abierto desde el frontend con la URL firmada visible).
📸 **E32** *Properties → Bucket Versioning: Enabled* (y *Show versions* de un archivo reemplazado).

---

## 3. EC2 backend (Actividades 1, 4 y 5)

1. Launch instance `petcare-backend`, **Ubuntu Server 24.04 LTS**, `t3.small` (o t3.micro), key pair, **sg-backend**.
2. Advanced details → **IAM instance profile: LabInstanceProfile** (así boto3 obtiene credenciales temporales; no hay llaves en el código ni en el `.env`).
3. Conéctate y clona el repositorio:
   ```bash
   git clone https://github.com/TU_USUARIO/PetCare-Eva4.git && cd PetCare-Eva4
   sudo mkdir -p /etc/petcare
   sudo cp backend/.env.example /etc/petcare/petcare.env && sudo nano /etc/petcare/petcare.env
   ```
   Completa: `DJANGO_SECRET_KEY` y `API_GATEWAY_SECRET` (genera cada uno con `python3 -c "import secrets;print(secrets.token_urlsafe(50))"`), `DB_HOST`, `DB_USER=petcare_app`, `DB_PASSWORD`, `AWS_STORAGE_BUCKET_NAME`, `CORS_ALLOWED_ORIGINS=http://IP_FRONTEND`, `DJANGO_ALLOWED_HOSTS` (incluye la **IP pública y el DNS público** de esta EC2: API Gateway envía ese Host).
4. Instala todo:
   ```bash
   sudo bash infra/scripts/instalar_backend.sh
   ```
5. Datos demo (define antes las claves demo en el `.env` o se generan aleatorias):
   ```bash
   cd /srv/petcare/backend
   sudo -u petcare bash -c 'set -a; source /etc/petcare/petcare.env; set +a; /srv/petcare/venv/bin/python manage.py cargar_demo'
   ```
6. Prueba local: `curl http://localhost/api/health/` → `{"estado":"ok","base_datos":"ok",...}`.

📸 **E10** EC2 → Instances: las dos instancias (frontend y backend) con sus IP y grupos.
📸 **E13** `sudo ls -l /etc/petcare/` (petcare.env con permisos `-rw-r-----`) y `.gitignore` mostrando `.env`. **No muestres los valores.**

### Contraseñas (Actividad 3)
```bash
cd /srv/petcare/backend
sudo -u petcare bash -c 'set -a; source /etc/petcare/petcare.env; set +a; /srv/petcare/venv/bin/python manage.py ver_hash --usuario admin'
sudo -u petcare bash -c 'set -a; source /etc/petcare/petcare.env; set +a; /srv/petcare/venv/bin/python manage.py ver_hash --demo "Prueba2026!"'
psql "host=ENDPOINT_RDS dbname=petcare_db user=petcare_app sslmode=require" -c "SELECT username, left(password, 45) AS password FROM auth_user;"
```
Nota: los usuarios creados en la Eva 3 tienen hash `pbkdf2_sha256$...`. Al iniciar sesión, Django los re-hashea automáticamente con Argon2 (primer hasher de la lista). Puedes mostrar el antes/después.

📸 **E15** `ver_hash --usuario admin` + SELECT en `auth_user` (se ve `argon2$argon2id$...`, nunca la clave).
📸 **E16** `ver_hash --demo`: misma clave → dos hashes distintos por el salt.

---

## 4. Amazon API Gateway – REST API (Actividad 4)

1. API Gateway → Create API → **REST API** → Build → New API `petcare-api`, endpoint **Regional**.
2. Create resource → **Proxy resource** activado, path `{proxy+}`, CORS **desactivado** (CORS lo maneja Django).
3. Método `ANY` → Integration type **HTTP**, **HTTP proxy integration ON**, método `ANY`, Endpoint URL:
   `http://DNS_PUBLICO_EC2_BACKEND/{proxy}`
4. En el método `ANY` → *Integration request* → Edit → **URL request headers parameters** → Add:
   Name `X-Origin-Verify`, Mapped from `'EL_MISMO_VALOR_DE_API_GATEWAY_SECRET'` (con comillas simples = valor fijo).
5. **Deploy API** → New stage `prod`.
6. Stage `prod` → *Stage details* → Edit → **Throttling**: Rate **2** requests/s, Burst **5** requests. Save.
   (CLI equivalente):
   ```bash
   aws apigateway update-stage --rest-api-id ID_API --stage-name prod --patch-operations \
     op=replace,path=/*/*/throttling/rateLimit,value=2 op=replace,path=/*/*/throttling/burstLimit,value=5
   ```
7. **Gateway responses** → `THROTTLED` y `DEFAULT_4XX` → Add response header `Access-Control-Allow-Origin` = `'http://IP_FRONTEND'` → Deploy otra vez. Sin esto, el navegador muestra un error CORS en vez del 429.
8. La URL de invocación queda como `https://ID_API.execute-api.us-east-1.amazonaws.com/prod`.

Pruebas (desde tu PC):
```bash
API=https://ID_API.execute-api.us-east-1.amazonaws.com/prod

# JWT
curl -s -X POST $API/api/auth/token/ -H "Content-Type: application/json" \
     -d '{"username":"recepcion","password":"SU_CLAVE"}'
ACCESS=...   # copie el valor "access"

# Rate limit: 30 solicitudes, 15 en paralelo -> se ven 200 y 429
python3 scripts/prueba_rate_limit.py $API/api/health/ --total 30 --concurrencia 15
python3 scripts/prueba_rate_limit.py $API/api/tutores/ --token $ACCESS

# Saltarse API Gateway no funciona:
curl -i http://IP_PUBLICA_EC2_BACKEND/api/tutores/ -H "Authorization: Bearer $ACCESS"   # 403
```

📸 **E21** recurso `/{proxy+}` → `ANY` → Integration request (HTTP proxy + header `X-Origin-Verify`; tapa el valor).
📸 **E22** Stage `prod` → Throttling: rate 2, burst 5.
📸 **E23** salida de `prueba_rate_limit.py` con respuestas **429**.
📸 **E24** `curl` directo a la EC2 → 403 "Acceso permitido solo a través de API Gateway".
📸 **E25** Gateway responses con el encabezado CORS (opcional).

---

## 5. EC2 frontend (Actividad 1)

1. Launch instance `petcare-frontend`, Ubuntu 24.04, `t3.micro`, **sg-frontend**.
2. Clona el repo y ejecuta:
   ```bash
   sudo API_URL=https://ID_API.execute-api.us-east-1.amazonaws.com/prod BUCKET=petcare-recursos-TUNOMBRE \
        BACKEND_URL=http://IP_PUBLICA_EC2_BACKEND bash infra/scripts/instalar_frontend.sh
   ```
3. Abre `http://IP_FRONTEND`, inicia sesión y crea un tutor.

📸 **E07** frontend creando un registro + DevTools → Network: `POST .../prod/api/tutores/` con `Authorization: Bearer ...` y respuesta **201** JSON.
📸 **E08** el mismo registro en RDS:
```bash
psql "host=ENDPOINT_RDS dbname=petcare_db user=petcare_app sslmode=require" -c "SELECT id, rut, nombre_completo FROM clinica_tutor ORDER BY id DESC LIMIT 3;"
```

---

## 6. Evidencias de la API (Actividad 1)

```bash
# Sin token -> 401
curl -i $API/api/tutores/
# CRUD con token (recepcion)
curl -i -X POST  $API/api/tutores/    -H "Authorization: Bearer $ACCESS" -H "Content-Type: application/json" \
     -d '{"rut":"12.345.678-5","nombre_completo":"Ana Pérez","telefono":"+56911112222","email":"ana@correo.cl","direccion":"Temuco"}'
curl -i        $API/api/tutores/ID/    -H "Authorization: Bearer $ACCESS"
curl -i -X PATCH $API/api/tutores/ID/  -H "Authorization: Bearer $ACCESS" -H "Content-Type: application/json" -d '{"telefono":"+56933334444"}'
curl -i -X DELETE $API/api/tutores/ID/ -H "Authorization: Bearer $ACCESS"
# Validación -> 400
curl -i -X POST $API/api/tutores/ -H "Authorization: Bearer $ACCESS" -H "Content-Type: application/json" \
     -d '{"rut":"12345678-0","nombre_completo":"X","telefono":"1","email":"x@x.cl","direccion":"X"}'
# Autorización por rol -> 403 (recepción no ve fichas clínicas)
curl -i $API/api/fichas/ -H "Authorization: Bearer $ACCESS"
```
Ver el contenido del JWT **localmente** (no pegues tokens en sitios web):
```bash
echo $ACCESS | cut -d. -f2 | tr '_-' '/+' | base64 -d 2>/dev/null; echo
```
Pruebas automatizadas (en tu PC, sin PostgreSQL):
```bash
cd backend && DB_ENGINE=sqlite DJANGO_DEBUG=True python manage.py test clinica -v 2
```

📸 **E01** Swagger en `http://IP_PUBLICA_EC2_BACKEND/api/docs/`.
📸 **E02** login JWT (access/refresh). 📸 **E03** 401 sin token. 📸 **E04** POST 201 / GET 200 / PATCH 200 / DELETE 204.
📸 **E05** 400 por RUT inválido. 📸 **E06** 403 de recepción en `/api/fichas/`. 📸 **E09** tests OK. 📸 **E14** payload del JWT decodificado.

---

## 7. SAST y DAST (Actividad 2)

```bash
# SonarQube (en tu PC con Docker)
docker run -d --name sonarqube -p 9000:9000 sonarqube:community
SONAR_TOKEN=xxxx ./seguridad/ejecutar_sonarqube.sh

# OWASP ZAP Baseline (escaneo pasivo) contra TU aplicación
./seguridad/ejecutar_zap.sh http://IP_FRONTEND
./seguridad/ejecutar_zap.sh $API/api/health/
```
Sugerencia para mostrar un hallazgo real con antes/después: analiza primero el código de la **Eva 3** (rama o carpeta aparte). SonarQube debería marcar la clave fija `petcare_secret_2026` de `generar_backup_api` y las contraseñas escritas en `cargar_demo.py`; luego analiza la Eva 4, donde ya no están. En ZAP, compara el escaneo del frontend antes y después de agregar los encabezados de seguridad de `infra/nginx/petcare-frontend.conf`.

📸 **E17** dashboard SonarQube. 📸 **E18** detalle del hallazgo + corrección. 📸 **E19** resumen del reporte ZAP. 📸 **E20** alerta analizada + re-escaneo.

---

## 8. CloudWatch y SNS (Actividad 7)

1. SNS → Create topic `petcare-alertas` (Standard) → Create subscription → Email → confirma el correo.
2. CloudWatch → Alarms → Create alarm → EC2 → Per-Instance Metrics → `CPUUtilization` de `petcare-backend`.
   Statistic Average, period 5 min, **> 70 %**, 2 de 2 datapoints → acción: notificar a `petcare-alertas`.
   ```bash
   aws cloudwatch put-metric-alarm --alarm-name petcare-backend-cpu-alta \
     --namespace AWS/EC2 --metric-name CPUUtilization --dimensions Name=InstanceId,Value=i-XXXX \
     --statistic Average --period 300 --evaluation-periods 2 --threshold 70 \
     --comparison-operator GreaterThanThreshold --alarm-actions arn:aws:sns:us-east-1:CUENTA:petcare-alertas
   ```
3. (Opcional, muy útil para la defensa) alarma `4XXError` de API Gateway (`ApiName=petcare-api`) > 10 en 1 min: se dispara con la prueba de rate limit.
4. Dashboard `PetCare` con CPUUtilization, NetworkIn, StatusCheckFailed de ambas EC2 y `mem_used_percent` (agente).
5. Logs: el agente envía `/petcare/backend/app` (incluye `LOGIN_FALLIDO` y accesos directos bloqueados). Opcional: *Metric filter* con patrón `LOGIN_FALLIDO` → alarma.

📸 **E33** métricas/dashboard. 📸 **E34** alarma configurada (umbral + acción SNS). 📸 **E35** suscripción SNS confirmada (y el correo si llegó). 📸 **E36** log group con eventos `LOGIN_FALLIDO`.

---

## 9. Respaldos (Actividad 8)

1. RDS → `petcare-db` → *Maintenance & backups*: retention 7 días, ventana, *Latest restore time*.
2. Actions → **Take snapshot** → `petcare-manual-eva4`.
3. Recuperación (solo mostrar, no es necesario ejecutarla): Actions → **Restore to point in time** (crea una instancia nueva) o Snapshots → **Restore snapshot**.

**Ampliación – respaldo cada 7 horas** (`infra/lambda_respaldo_rds/`):
1. Lambda → Create function `petcare-respaldo-7h`, Python 3.12, *Use an existing role* → **LabRole**. Pega `lambda_function.py`. Timeout 30 s.
   Variables: `DB_INSTANCE_ID=petcare-db`, `SNS_TOPIC_ARN=arn:...:petcare-alertas`, `RETENER=8`.
2. Test con evento `{}` → debe aparecer el snapshot `petcare-auto-...`.
3. **EventBridge Scheduler** → Create schedule `petcare-cada-7h` → Recurring → Rate-based `rate(7 hours)` → Target Lambda `petcare-respaldo-7h` → role **LabRole**.
   Si el laboratorio no deja usar LabRole en Scheduler: EventBridge → **Rules** → Schedule `rate(7 hours)` → target la Lambda (usa permiso basado en recurso, no necesita rol).

📸 **E37** configuración de backups automáticos. 📸 **E38** snapshot manual *Available*. 📸 **E39** Lambda + schedule `rate(7 hours)`. 📸 **E40** log de ejecución en CloudWatch y snapshot `petcare-auto-*`.

---

## 10. Antes de la defensa

- Learner Lab se apaga al terminar la sesión: **las IP públicas cambian** al reiniciar las EC2. Actualiza `DJANGO_ALLOWED_HOSTS`, la integración de API Gateway (re-deploy), `CORS_ALLOWED_ORIGINS`, `config.js` del frontend y el CORS del bucket. Una **Elastic IP** por instancia evita esto (si el laboratorio lo permite).
- Ten abiertas en pestañas: frontend, Swagger, consola RDS, API Gateway (throttling), S3, CloudWatch (alarma) y el informe con el índice de evidencias.
