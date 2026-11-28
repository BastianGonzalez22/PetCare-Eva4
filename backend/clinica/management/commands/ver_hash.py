"""Evidencia de la Actividad 3: muestra cómo queda guardada una contraseña.

Uso:
    python manage.py ver_hash --usuario admin
    python manage.py ver_hash --demo "MiClave2026!"   (no toca la base de datos)
"""
from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import check_password, identify_hasher, make_password
from django.core.management.base import BaseCommand, CommandError


class Command(BaseCommand):
    help = "Muestra el formato del hash de una contraseña (algoritmo, parámetros, salt y hash)."

    def add_arguments(self, parser):
        parser.add_argument('--usuario', help='Usuario existente cuyo hash se desea inspeccionar')
        parser.add_argument('--demo', help='Contraseña de prueba para hashearla dos veces y comparar')

    def describir(self, codificado):
        hasher = identify_hasher(codificado)
        detalle = hasher.safe_summary(codificado)  # Django oculta parte del salt/hash
        self.stdout.write(f"  Algoritmo : {hasher.algorithm}")
        for clave, valor in detalle.items():
            self.stdout.write(f"  {clave:<10}: {valor}")
        self.stdout.write(f"  Guardado  : {codificado[:60]}... ({len(codificado)} caracteres)")

    def handle(self, *args, **opciones):
        if opciones['usuario']:
            try:
                user = get_user_model().objects.get(username=opciones['usuario'])
            except get_user_model().DoesNotExist:
                raise CommandError('El usuario no existe.')
            self.stdout.write(self.style.SUCCESS(f"Columna auth_user.password de '{user.username}':"))
            self.describir(user.password)
            self.stdout.write("  -> La contraseña en texto plano NO aparece en la base de datos.")

        if opciones['demo']:
            clave = opciones['demo']
            h1, h2 = make_password(clave), make_password(clave)
            self.stdout.write(self.style.SUCCESS("Misma contraseña hasheada dos veces:"))
            self.describir(h1)
            self.describir(h2)
            self.stdout.write(f"  ¿Hashes iguales?        {h1 == h2}  (distinto salt -> distinto hash)")
            self.stdout.write(f"  check_password(h1)      {check_password(clave, h1)}")
            self.stdout.write(f"  check_password(h2)      {check_password(clave, h2)}")
            self.stdout.write(f"  check_password(errónea) {check_password(clave + 'x', h1)}")

        if not opciones['usuario'] and not opciones['demo']:
            raise CommandError('Indique --usuario o --demo.')
