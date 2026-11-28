import logging

from django.apps import AppConfig


class ClinicaConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'clinica'

    def ready(self):
        from django.contrib.auth.signals import user_logged_in, user_login_failed

        log = logging.getLogger('petcare.seguridad')

        def login_fallido(sender, credentials, request=None, **kwargs):
            # Nunca se registra la contraseña: solo el usuario intentado y la IP.
            ip = request.META.get('REMOTE_ADDR') if request is not None else '-'
            log.warning('LOGIN_FALLIDO usuario=%s ip=%s', credentials.get('username', '?'), ip)

        def login_ok(sender, request, user, **kwargs):
            log.info('LOGIN_OK usuario=%s', user.username)

        user_login_failed.connect(login_fallido, dispatch_uid='petcare_login_fallido')
        user_logged_in.connect(login_ok, dispatch_uid='petcare_login_ok')
