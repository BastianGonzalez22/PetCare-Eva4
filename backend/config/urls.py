from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_yasg import openapi
from drf_yasg.views import get_schema_view
from rest_framework import permissions
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenVerifyView

from clinica.views import (
    CitaMedicaViewSet, FichaClinicaViewSet, LoginJWTView, MascotaViewSet, RecordatorioPreventivoViewSet,
    RefrescarJWTView, TutorViewSet, VeterinarioViewSet, health, logout_jwt, recursos_s3, resumen,
    usuario_actual,
)

schema_view = get_schema_view(
    openapi.Info(
        title="PetCare API",
        default_version='v2',
        description=(
            "API REST de la Clínica Veterinaria PetCare (Evaluación 4).\n\n"
            "1) Obtenga un token en POST /api/auth/token/.\n"
            "2) Presione 'Authorize' y escriba: Bearer <access>."
        ),
    ),
    public=True,
    # La documentación es pública; los datos no: cada endpoint exige JWT y permisos.
    permission_classes=(permissions.AllowAny,),
)

router = DefaultRouter()
router.register(r'tutores', TutorViewSet)
router.register(r'mascotas', MascotaViewSet)
router.register(r'veterinarios', VeterinarioViewSet)
router.register(r'citas', CitaMedicaViewSet)
router.register(r'fichas', FichaClinicaViewSet)
router.register(r'recordatorios', RecordatorioPreventivoViewSet)

urlpatterns = [
    path('admin/', admin.site.urls),

    # Autenticación JWT
    path('api/auth/token/', LoginJWTView.as_view(), name='token_obtener'),
    path('api/auth/token/refresh/', RefrescarJWTView.as_view(), name='token_refrescar'),
    path('api/auth/token/verify/', TokenVerifyView.as_view(), name='token_verificar'),
    path('api/auth/logout/', logout_jwt, name='token_logout'),
    path('api/auth/me/', usuario_actual, name='usuario_actual'),

    # Utilidades
    path('api/health/', health, name='health'),
    path('api/resumen/', resumen, name='resumen'),
    path('api/recursos/', recursos_s3, name='recursos_s3'),

    # CRUD
    path('api/', include(router.urls)),

    # Documentación
    path('api/docs/', schema_view.with_ui('swagger', cache_timeout=0), name='schema-swagger-ui'),
    path('api/docs.json', schema_view.without_ui(cache_timeout=0), name='schema-json'),
]

if settings.DEBUG and not settings.USE_S3:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
