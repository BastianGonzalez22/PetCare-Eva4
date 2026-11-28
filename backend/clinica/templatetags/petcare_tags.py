from django import template
from django.utils import timezone
from clinica.models import Mascota, CitaMedica, RecordatorioPreventivo

register = template.Library()

@register.simple_tag
def obtener_metricas_admin():
    hoy = timezone.now().date()
    return {
        'citas_hoy': CitaMedica.objects.filter(fecha=hoy, estado='PROGRAMADA').count(),
        'recordatorios_atrasados': RecordatorioPreventivo.objects.filter(
            fecha_programada__lt=hoy
        ).exclude(estado='REALIZADO').count(),
        'total_mascotas': Mascota.objects.count(),
    }

@register.simple_tag
def frontend_url():
    """URL del frontend React (EC2 frontend) para el enlace del Django Admin."""
    from django.conf import settings
    return getattr(settings, 'FRONTEND_URL', '') or '/admin/'
