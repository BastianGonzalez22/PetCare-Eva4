"""
Configuración de PetCare (Evaluación 4).

Todo valor sensible se lee desde variables de entorno (.env en desarrollo,
archivo de entorno de systemd o AWS Secrets Manager en producción).
Nunca se escriben credenciales en el código fuente.
"""
import json
import os
from datetime import timedelta
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / '.env')


def env_bool(nombre, defecto=False):
    return os.environ.get(nombre, str(defecto)).strip().lower() in ('true', '1', 'yes', 'si')


def env_list(nombre, defecto=''):
    return [v.strip() for v in os.environ.get(nombre, defecto).split(',') if v.strip()]


# ---------------------------------------------------------------------------
# Núcleo
# ---------------------------------------------------------------------------
DEBUG = env_bool('DJANGO_DEBUG', False)
SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY', '')
if not SECRET_KEY:
    if DEBUG:
        from django.core.management.utils import get_random_secret_key
        SECRET_KEY = get_random_secret_key()  # clave temporal al azar: ya no hay claves escritas en el código
    else:
        raise ImproperlyConfigured('Defina DJANGO_SECRET_KEY en el entorno (no se permite vacía en producción).')

ALLOWED_HOSTS = env_list('DJANGO_ALLOWED_HOSTS', '127.0.0.1,localhost')

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'corsheaders',
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'drf_yasg',
    'storages',
    'clinica',
]

# CorsMiddleware debe ir lo más arriba posible (antes de CommonMiddleware),
# según la documentación de django-cors-headers.
MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'clinica.middleware.OrigenApiGatewayMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [BASE_DIR / 'templates'],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'


# ---------------------------------------------------------------------------
# Base de datos: PostgreSQL en Amazon RDS
# ---------------------------------------------------------------------------
def credenciales_bd():
    """Lee usuario/clave desde AWS Secrets Manager si DB_SECRET_ARN está definido;
    si no, usa DB_USER / DB_PASSWORD del entorno."""
    secreto = os.environ.get('DB_SECRET_ARN')
    if secreto:
        import boto3  # import diferido: solo se necesita en AWS
        cliente = boto3.client('secretsmanager', region_name=os.environ.get('AWS_REGION', 'us-east-1'))
        datos = json.loads(cliente.get_secret_value(SecretId=secreto)['SecretString'])
        return datos['username'], datos['password']
    return os.environ.get('DB_USER', 'postgres'), os.environ.get('DB_PASSWORD', '')


if os.environ.get('DB_ENGINE', 'postgresql') == 'sqlite':
    # Solo para ejecutar las pruebas automatizadas sin un servidor PostgreSQL.
    DATABASES = {'default': {'ENGINE': 'django.db.backends.sqlite3', 'NAME': BASE_DIR / 'db_pruebas.sqlite3'}}
else:
    _db_user, _db_password = credenciales_bd()
    _db_options = {'sslmode': os.environ.get('DB_SSLMODE', 'prefer')}
    if os.environ.get('DB_SSLROOTCERT'):
        # Certificado de la CA de RDS (global-bundle.pem) para sslmode=verify-full
        _db_options['sslrootcert'] = os.environ['DB_SSLROOTCERT']
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.postgresql',
            'NAME': os.environ.get('DB_NAME', 'petcare_db'),
            'USER': _db_user,
            'PASSWORD': _db_password,
            'HOST': os.environ.get('DB_HOST', 'localhost'),
            'PORT': os.environ.get('DB_PORT', '5432'),
            'CONN_MAX_AGE': 60,
            'OPTIONS': _db_options,
        }
    }


# ---------------------------------------------------------------------------
# Contraseñas: hashing y validación
# ---------------------------------------------------------------------------
# El primer hasher de la lista es el que se usa para guardar contraseñas nuevas.
# Los siguientes permiten verificar (y re-hashear al iniciar sesión) contraseñas
# antiguas guardadas con PBKDF2, que era el valor por defecto en la Evaluación 3.
PASSWORD_HASHERS = [
    'django.contrib.auth.hashers.Argon2PasswordHasher',
    'django.contrib.auth.hashers.PBKDF2PasswordHasher',
    'django.contrib.auth.hashers.PBKDF2SHA1PasswordHasher',
    'django.contrib.auth.hashers.ScryptPasswordHasher',
]

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator', 'OPTIONS': {'min_length': 8}},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]


# ---------------------------------------------------------------------------
# Django REST Framework + JWT
# ---------------------------------------------------------------------------
REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework_simplejwt.authentication.JWTAuthentication',
        # Sesión solo para las vistas HTML heredadas de la Eva 3 y el navegador de DRF
        'rest_framework.authentication.SessionAuthentication',
    ],
    # Por defecto todo exige usuario autenticado; cada ViewSet agrega además
    # StrictDjangoModelPermissions (permiso por rol y por modelo).
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    # Segunda capa de limitación (la primera es API Gateway).
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle',
        'rest_framework.throttling.ScopedRateThrottle',
    ],
    'DEFAULT_THROTTLE_RATES': {
        'anon': os.environ.get('THROTTLE_ANON', '60/minute'),
        'user': os.environ.get('THROTTLE_USER', '300/minute'),
        'login': os.environ.get('THROTTLE_LOGIN', '10/minute'),
    },
    'NUM_PROXIES': int(os.environ['NUM_PROXIES']) if os.environ.get('NUM_PROXIES') else None,
    'DEFAULT_RENDERER_CLASSES': [
        'rest_framework.renderers.JSONRenderer',
        'rest_framework.renderers.BrowsableAPIRenderer',
    ] if DEBUG else ['rest_framework.renderers.JSONRenderer'],
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(minutes=int(os.environ.get('JWT_ACCESS_MIN', '15'))),
    'REFRESH_TOKEN_LIFETIME': timedelta(hours=int(os.environ.get('JWT_REFRESH_HORAS', '8'))),
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
    'UPDATE_LAST_LOGIN': True,
    'ALGORITHM': 'HS256',
    'SIGNING_KEY': os.environ.get('JWT_SIGNING_KEY', SECRET_KEY),
    'AUTH_HEADER_TYPES': ('Bearer',),
}

SWAGGER_SETTINGS = {
    'SECURITY_DEFINITIONS': {
        'Bearer': {'type': 'apiKey', 'name': 'Authorization', 'in': 'header',
                   'description': 'Escriba: Bearer <token de acceso>'},
    },
    'USE_SESSION_AUTH': False,
}


# ---------------------------------------------------------------------------
# CORS / CSRF: solo el frontend autorizado puede llamar a la API desde el navegador
# ---------------------------------------------------------------------------
CORS_ALLOWED_ORIGINS = env_list('CORS_ALLOWED_ORIGINS', 'http://localhost:5173,http://127.0.0.1:5173')
CORS_ALLOW_CREDENTIALS = False  # JWT viaja en el encabezado Authorization, no en cookies
CSRF_TRUSTED_ORIGINS = env_list('CSRF_TRUSTED_ORIGINS', '')

# Secreto compartido entre API Gateway y el backend (ver clinica/middleware.py).
API_GATEWAY_SECRET = os.environ.get('API_GATEWAY_SECRET', '')


# ---------------------------------------------------------------------------
# Encabezados y cookies de seguridad
# ---------------------------------------------------------------------------
USA_HTTPS = env_bool('DJANGO_HTTPS', False)
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = 'same-origin'
SECURE_CROSS_ORIGIN_OPENER_POLICY = 'same-origin'
X_FRAME_OPTIONS = 'DENY'
SESSION_COOKIE_AGE = 3600
SESSION_SAVE_EVERY_REQUEST = True
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = 'Lax'
CSRF_COOKIE_SAMESITE = 'Lax'
SESSION_COOKIE_SECURE = USA_HTTPS
CSRF_COOKIE_SECURE = USA_HTTPS
if USA_HTTPS:
    SECURE_HSTS_SECONDS = 31536000
    SECURE_HSTS_INCLUDE_SUBDOMAINS = True

DATA_UPLOAD_MAX_MEMORY_SIZE = 6 * 1024 * 1024
FILE_UPLOAD_MAX_MEMORY_SIZE = 6 * 1024 * 1024


# ---------------------------------------------------------------------------
# Internacionalización
# ---------------------------------------------------------------------------
LANGUAGE_CODE = 'es-cl'
TIME_ZONE = 'America/Santiago'
USE_I18N = True
USE_TZ = True


# ---------------------------------------------------------------------------
# Archivos: estáticos del admin con WhiteNoise, archivos de la app en S3
# ---------------------------------------------------------------------------
STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

USE_S3 = env_bool('USE_S3', False)
STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage'},
}
if USE_S3:
    # Las credenciales NO se escriben aquí: en EC2 boto3 usa el rol de la instancia
    # (LabInstanceProfile / LabRole en AWS Academy).
    AWS_STORAGE_BUCKET_NAME = os.environ['AWS_STORAGE_BUCKET_NAME']
    AWS_S3_REGION_NAME = os.environ.get('AWS_S3_REGION_NAME', 'us-east-1')
    AWS_S3_SIGNATURE_VERSION = 's3v4'
    AWS_DEFAULT_ACL = None              # el bucket es privado; no se ponen ACL públicas
    AWS_QUERYSTRING_AUTH = True         # las URL que entrega la API son prefirmadas
    AWS_QUERYSTRING_EXPIRE = int(os.environ.get('S3_URL_EXPIRA_SEG', '900'))
    AWS_S3_FILE_OVERWRITE = False
    AWS_S3_OBJECT_PARAMETERS = {'ServerSideEncryption': os.environ.get('S3_SSE', 'AES256')}
    if os.environ.get('S3_KMS_KEY_ID'):
        AWS_S3_OBJECT_PARAMETERS = {'ServerSideEncryption': 'aws:kms', 'SSEKMSKeyId': os.environ['S3_KMS_KEY_ID']}
    STORAGES['default'] = {
        'BACKEND': 'storages.backends.s3.S3Storage',
        'OPTIONS': {'location': 'media'},
    }

LOGIN_URL = '/admin/login/'
LOGIN_REDIRECT_URL = '/admin/'
LOGOUT_REDIRECT_URL = '/admin/login/'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'


# ---------------------------------------------------------------------------
# Registro (logs): salida estándar -> journald/archivo -> agente CloudWatch
# ---------------------------------------------------------------------------
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'simple': {'format': '%(asctime)s %(levelname)s %(name)s %(message)s'},
    },
    'handlers': {
        'consola': {'class': 'logging.StreamHandler', 'formatter': 'simple'},
    },
    'root': {'handlers': ['consola'], 'level': 'INFO'},
    'loggers': {
        'django.security': {'handlers': ['consola'], 'level': 'WARNING', 'propagate': False},
        'django.request': {'handlers': ['consola'], 'level': 'WARNING', 'propagate': False},
        'petcare.seguridad': {'handlers': ['consola'], 'level': 'INFO', 'propagate': False},
    },
}
FRONTEND_URL = os.environ.get('FRONTEND_URL', '')
