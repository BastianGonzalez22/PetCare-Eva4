import hmac
import logging

from django.conf import settings
from django.http import JsonResponse

log = logging.getLogger('petcare.seguridad')

RUTAS_LIBRES = ('/api/health/', '/api/docs')  # salud y documentación (no exponen datos)


class OrigenApiGatewayMiddleware:
    """Obliga a que las peticiones a /api/ lleguen a través de Amazon API Gateway.

    API Gateway agrega el encabezado X-Origin-Verify con un secreto compartido
    (configurado en la integración). Si alguien llama directo a la IP de la EC2
    para saltarse el rate limit, no conoce el secreto y recibe 403.
    Si API_GATEWAY_SECRET está vacío (desarrollo local) el control se desactiva.
    """

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        secreto = settings.API_GATEWAY_SECRET
        if secreto and request.path.startswith('/api/') and not request.path.startswith(RUTAS_LIBRES):
            recibido = request.headers.get('X-Origin-Verify', '')
            if not hmac.compare_digest(recibido.encode(), secreto.encode()):
                log.warning('Acceso directo a la API bloqueado: ip=%s ruta=%s',
                            request.META.get('REMOTE_ADDR'), request.path)
                return JsonResponse(
                    {'detail': 'Acceso permitido solo a través de API Gateway.'}, status=403)
        return self.get_response(request)
