import logging
from datetime import date as _date

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import connection
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes, throttle_classes
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .models import (
    CitaMedica, FichaClinica, Mascota, RecordatorioPreventivo, Tutor, Veterinario, bloque_en_horario,
)
from .permissions import StrictDjangoModelPermissions
from .serializers import (
    AdjuntoFichaSerializer, CitaMedicaSerializer, FichaClinicaSerializer, MascotaSerializer, RecordatorioPreventivoSerializer,
    TutorSerializer, UsuarioActualSerializer, VeterinarioSerializer,
)

log = logging.getLogger('petcare.seguridad')


# ---------------------------------------------------------------------------
# Autenticación JWT
# ---------------------------------------------------------------------------
class LoginJWTView(TokenObtainPairView):
    """POST /api/auth/token/ {username, password} -> {access, refresh}.
    Tiene su propio límite ('login') para frenar ataques de fuerza bruta."""
    throttle_scope = 'login'

    def post(self, request, *args, **kwargs):
        respuesta = super().post(request, *args, **kwargs)
        if respuesta.status_code == 200:
            log.info('LOGIN_JWT_OK usuario=%s', request.data.get('username'))
        return respuesta


class RefrescarJWTView(TokenRefreshView):
    throttle_scope = 'login'


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_jwt(request):
    """Invalida el refresh token (lista negra) para cerrar sesión de verdad."""
    token = request.data.get('refresh')
    if not token:
        return Response({'detail': 'Debe enviar el refresh token.'}, status=status.HTTP_400_BAD_REQUEST)
    try:
        RefreshToken(token).blacklist()
    except TokenError:
        return Response({'detail': 'Token inválido o ya revocado.'}, status=status.HTTP_400_BAD_REQUEST)
    return Response(status=status.HTTP_205_RESET_CONTENT)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def usuario_actual(request):
    return Response(UsuarioActualSerializer(request.user).data)


# ---------------------------------------------------------------------------
# Utilidades: salud, resumen y recursos de S3
# ---------------------------------------------------------------------------
@api_view(['GET'])
@permission_classes([AllowAny])
@throttle_classes([AnonRateThrottle])
def health(request):
    """Endpoint liviano para probar API Gateway, el rate limit y la conexión con RDS."""
    try:
        with connection.cursor() as cursor:
            cursor.execute('SELECT 1')
        bd = 'ok'
    except Exception:  # se informa el estado sin exponer el detalle del error
        log.exception('Fallo de conexión con la base de datos en /api/health/')
        bd = 'error'
    codigo = status.HTTP_200_OK if bd == 'ok' else status.HTTP_503_SERVICE_UNAVAILABLE
    return Response({'estado': 'ok' if bd == 'ok' else 'degradado', 'base_datos': bd,
                     'hora': timezone.now().isoformat()}, status=codigo)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def resumen(request):
    hoy = timezone.now().date()
    return Response({
        'tutores': Tutor.objects.count(),
        'mascotas': Mascota.objects.count(),
        'veterinarios_activos': Veterinario.objects.filter(activo=True).count(),
        'citas_hoy': CitaMedica.objects.filter(fecha=hoy).exclude(estado='CANCELADA').count(),
        'recordatorios_atrasados': RecordatorioPreventivo.objects.filter(
            fecha_programada__lt=hoy).exclude(estado='REALIZADO').count(),
    })


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def recursos_s3(request):
    """Lista los recursos de la carpeta 'publico/' del bucket (logo, PDF, etc.)
    y entrega URL prefirmadas temporales. El bucket sigue siendo privado."""
    if not settings.USE_S3:
        return Response({'s3': False, 'recursos': []})
    import boto3
    cliente = boto3.client('s3', region_name=settings.AWS_S3_REGION_NAME)
    respuesta = cliente.list_objects_v2(Bucket=settings.AWS_STORAGE_BUCKET_NAME, Prefix='publico/', MaxKeys=50)
    recursos = []
    for objeto in respuesta.get('Contents', []):
        if objeto['Key'].endswith('/'):
            continue
        url = cliente.generate_presigned_url(
            'get_object',
            Params={'Bucket': settings.AWS_STORAGE_BUCKET_NAME, 'Key': objeto['Key']},
            ExpiresIn=settings.AWS_QUERYSTRING_EXPIRE,
        )
        recursos.append({'nombre': objeto['Key'].removeprefix('publico/'), 'tamano': objeto['Size'], 'url': url})
    return Response({'s3': True, 'expira_en_segundos': settings.AWS_QUERYSTRING_EXPIRE, 'recursos': recursos})


# ---------------------------------------------------------------------------
# CRUD de la API REST con permisos de modelo por rol
# ---------------------------------------------------------------------------
class ErroresModeloMixin:
    """Convierte ValidationError de Django en 400 de DRF (en vez de un 500)."""
    def handle_exception(self, exc):
        if isinstance(exc, DjangoValidationError):
            detalle = exc.message_dict if hasattr(exc, 'error_dict') else exc.messages
            exc = DRFValidationError(detalle)
        return super().handle_exception(exc)


class TutorViewSet(ErroresModeloMixin, viewsets.ModelViewSet):
    queryset = Tutor.objects.all()
    serializer_class = TutorSerializer
    permission_classes = [StrictDjangoModelPermissions]


class MascotaViewSet(ErroresModeloMixin, viewsets.ModelViewSet):
    # Eva 3 dejaba list/retrieve con AllowAny: cualquiera sin sesión podía leer
    # los datos de mascotas y tutores. En la Eva 4 se eliminó (ver informe, hallazgo H2).
    queryset = Mascota.objects.select_related('tutor').all()
    serializer_class = MascotaSerializer
    permission_classes = [StrictDjangoModelPermissions]


class VeterinarioViewSet(ErroresModeloMixin, viewsets.ModelViewSet):
    queryset = Veterinario.objects.all()
    serializer_class = VeterinarioSerializer
    permission_classes = [StrictDjangoModelPermissions]


class CitaMedicaViewSet(ErroresModeloMixin, viewsets.ModelViewSet):
    queryset = CitaMedica.objects.select_related('mascota', 'mascota__tutor', 'veterinario').all()
    serializer_class = CitaMedicaSerializer
    permission_classes = [StrictDjangoModelPermissions]

    @action(detail=False, methods=['get'])
    def disponibilidad(self, request):
        vet_id = request.query_params.get('veterinario_id')
        fecha = request.query_params.get('fecha')
        if not vet_id or not fecha:
            return Response({'error': 'Debe indicar veterinario_id y fecha'}, status=status.HTTP_400_BAD_REQUEST)
        if not str(vet_id).isdigit():
            return Response({'error': 'veterinario_id debe ser numérico'}, status=status.HTTP_400_BAD_REQUEST)
        try:
            dia = _date.fromisoformat(fecha)
        except ValueError:
            return Response({'error': 'Fecha inválida (use AAAA-MM-DD)'}, status=status.HTTP_400_BAD_REQUEST)

        ocupados = set(CitaMedica.objects.filter(veterinario_id=vet_id, fecha=dia)
                       .exclude(estado='CANCELADA').values_list('bloque_horario', flat=True))
        bloques = [
            {
                'codigo': codigo,
                'etiqueta': etiqueta,
                'disponible': codigo not in ocupados and bloque_en_horario(vet_id, dia, codigo),
            }
            for codigo, etiqueta in CitaMedica.BLOQUES_HORARIOS
        ]
        return Response(bloques)


class FichaClinicaViewSet(ErroresModeloMixin, viewsets.ModelViewSet):
    queryset = FichaClinica.objects.select_related('mascota', 'mascota__tutor', 'veterinario').all()
    serializer_class = FichaClinicaSerializer
    permission_classes = [StrictDjangoModelPermissions]

    @action(detail=True, methods=['post'], parser_classes=[MultiPartParser, FormParser],
            serializer_class=AdjuntoFichaSerializer)
    def adjunto(self, request, pk=None):
        """POST multipart con el campo 'archivo_adjunto' (PDF/JPG/PNG, máx. 5 MB).
        El archivo se guarda cifrado en S3 y la API devuelve una URL prefirmada."""
        ficha = self.get_object()
        serializer = AdjuntoFichaSerializer(ficha, data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(FichaClinicaSerializer(ficha, context={'request': request}).data,
                        status=status.HTTP_200_OK)


class RecordatorioPreventivoViewSet(ErroresModeloMixin, viewsets.ModelViewSet):
    queryset = RecordatorioPreventivo.objects.select_related('mascota', 'mascota__tutor').all()
    serializer_class = RecordatorioPreventivoSerializer
    permission_classes = [StrictDjangoModelPermissions]
