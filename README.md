# PetCare · Evaluación 4 — API RESTful con arquitectura AWS, integración y seguridad

* **Estudiante:** Bastián Marcelo González Moya
* **Asignatura:** Programación Backend — Evaluación N.º 4 (Unidad 3)
* **Proyecto:** Clínica Veterinaria PetCare (continuación de la Evaluación 3)

Sistema de gestión de tutores, mascotas, veterinarios, agenda de citas, fichas clínicas y recordatorios preventivos.
Backend en **Django REST Framework** con **JWT**, frontend en **React + Tailwind**, datos en **Amazon RDS PostgreSQL**, archivos en **Amazon S3**, API expuesta y limitada por **Amazon API Gateway**, monitoreo con **CloudWatch/SNS** y respaldos de **RDS** (+ Lambda cada 7 horas).

![Arquitectura](docs/arquitectura.png)

## Estructura del repositorio

| Carpeta | Contenido |
|---|---|
| `backend/` | Proyecto Django (`config/`, app `clinica/`, pruebas, comandos `crear_roles`, `cargar_demo`, `ver_hash`) |
| `frontend/` | SPA React + Tailwind con las mismas pantallas de la Eva 3 (agenda con calendario, fichas, recordatorios…). `dist/` ya compilado para servir con Nginx en la EC2 frontend |
| `infra/` | Nginx, systemd, agente CloudWatch, políticas S3, Lambda de respaldo y scripts de instalación |
| `seguridad/` | Configuración y scripts de SonarQube (SAST) y OWASP ZAP (DAST) |
| `scripts/` | `prueba_rate_limit.py` (demuestra el throttling de API Gateway) |
| `docs/` | Guía AWS paso a paso, endpoints, registro de uso de IA, diagrama y las plantillas HTML originales de la Eva 3 (`legado_eva3_templates/`) |

## Flujo de una solicitud

```
Navegador ──HTTP──▶ EC2 frontend (Nginx + React)
    │  fetch JSON + Authorization: Bearer <JWT>
    ▼
API Gateway (REST API, stage prod, throttling 2 rps / ráfaga 5)  ── agrega X-Origin-Verify
    ▼
EC2 backend (Nginx → gunicorn → Django REST Framework)
    ├── RDS PostgreSQL (puerto 5432 solo desde sg-backend, cifrado en reposo, TLS)
    └── S3 (bucket privado, SSE-S3, URL prefirmadas)
CloudWatch (métricas, logs, alarma → SNS) · RDS backups + snapshot · Lambda cada 7 h (EventBridge)
```

## Seguridad implementada (resumen)

| Control | Dónde |
|---|---|
| JWT (access 15 min, refresh 8 h, rotación y lista negra al cerrar sesión) | `config/settings.py` → `SIMPLE_JWT`, `clinica/views.py` |
| Autorización por rol y modelo (`view/add/change/delete`) | `clinica/permissions.py`, grupos `Veterinario` y `Recepcion` |
| Contraseñas con **Argon2id** (PBKDF2 como respaldo) + validadores | `PASSWORD_HASHERS`, `AUTH_PASSWORD_VALIDATORS` |
| Secretos fuera del código (`/etc/petcare/petcare.env` 640, rol IAM de la EC2, opción Secrets Manager) | `settings.py`, `.env.example` |
| Rate limit en API Gateway + segunda capa DRF (`login` 10/min contra fuerza bruta) | API Gateway, `REST_FRAMEWORK` |
| Bloqueo de acceso directo a la EC2 (`X-Origin-Verify`) | `clinica/middleware.py` |
| CORS restringido al frontend, encabezados de seguridad, CSP | `settings.py`, `infra/nginx/*.conf` |
| TLS hacia RDS (`sslmode=verify-full` con la CA de AWS) | `DB_SSLMODE`, `DB_SSLROOTCERT` |
| Archivos en S3 privado, cifrados, validados por extensión, tamaño y firma | `models.py`, `serializers.py` |
| Registro de logins fallidos y accesos bloqueados → CloudWatch Logs | `clinica/apps.py`, agente CloudWatch |

## Ejecución local

```bash
# Backend (PostgreSQL local o RDS)
cd backend
python -m venv venv && source venv/bin/activate      # Windows: .\venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env                                 # completar; para local: DJANGO_DEBUG=True, USE_S3=False,
                                                     # API_GATEWAY_SECRET= (vacío), DB_SSLMODE=prefer
python manage.py migrate
python manage.py cargar_demo                         # usa DEMO_*_PASSWORD o genera claves y las muestra
python manage.py runserver

# Pruebas automatizadas (sin PostgreSQL)
DB_ENGINE=sqlite DJANGO_DEBUG=True python manage.py test clinica -v 2

# Frontend
cd ../frontend
npm install
# editar public/config.js -> API_URL: 'http://127.0.0.1:8000'
npm run build && npm run dev                         # http://localhost:5173
```

## Despliegue en AWS

Ver **[docs/GUIA_AWS.md](docs/GUIA_AWS.md)** (paso a paso con las evidencias E01–E41 que pide la pauta).

## Endpoints

Documentación interactiva: `http://IP_EC2_BACKEND/api/docs/` · Detalle: **[docs/ENDPOINTS.md](docs/ENDPOINTS.md)**

## Roles

| Rol | Puede |
|---|---|
| Administrador | Todo (superusuario, Django Admin en `/admin/`) |
| Veterinario | Ver tutores/mascotas/veterinarios; gestionar citas, fichas clínicas (con adjuntos) y recordatorios |
| Recepción | CRUD de tutores, mascotas y citas; recordatorios. **Sin acceso a fichas clínicas** (403) |

Las contraseñas de los usuarios demo **no están en el repositorio**: se definen con `DEMO_ADMIN_PASSWORD`, `DEMO_VET_PASSWORD` y `DEMO_REC_PASSWORD` al ejecutar `cargar_demo`.

## Uso de IA

Ver [docs/prompts_ia.md](docs/prompts_ia.md).
