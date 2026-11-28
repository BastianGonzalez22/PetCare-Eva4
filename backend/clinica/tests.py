"""Pruebas automatizadas de la API (Evaluación 4).

Ejecutar sin PostgreSQL:
    DB_ENGINE=sqlite DJANGO_DEBUG=True python manage.py test clinica
"""
from django.contrib.auth.models import Group, User
from django.core.cache import cache
from django.core.management import call_command
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Tutor


class BaseAPITest(APITestCase):
    def setUp(self):
        cache.clear()  # reinicia los contadores de throttling entre pruebas
        call_command('crear_roles', verbosity=0)
        self.recepcion = User.objects.create_user('recepcion_test', password='ClaveSegura#2026')
        self.recepcion.groups.add(Group.objects.get(name='Recepcion'))
        self.vet = User.objects.create_user('vet_test', password='ClaveSegura#2026')
        self.vet.groups.add(Group.objects.get(name='Veterinario'))

    def token(self, usuario):
        r = self.client.post('/api/auth/token/', {'username': usuario, 'password': 'ClaveSegura#2026'},
                             format='json', HTTP_X_ORIGIN_VERIFY='secreto-de-prueba')
        self.assertEqual(r.status_code, status.HTTP_200_OK, r.content)
        return r.json()

    def autenticar(self, usuario):
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.token(usuario)['access']}")


class ContrasenasTest(BaseAPITest):
    def test_contrasena_no_se_guarda_en_texto_plano(self):
        guardado = User.objects.get(username='recepcion_test').password
        self.assertNotIn('ClaveSegura#2026', guardado)
        self.assertTrue(guardado.startswith('argon2$argon2id$'))

    def test_misma_clave_distinto_hash_por_salt(self):
        otro = User.objects.create_user('otro', password='ClaveSegura#2026')
        self.assertNotEqual(otro.password, self.recepcion.password)


class JWTTest(BaseAPITest):
    def test_login_entrega_access_y_refresh(self):
        datos = self.token('recepcion_test')
        self.assertIn('access', datos)
        self.assertIn('refresh', datos)

    def test_login_con_clave_erronea_responde_401(self):
        r = self.client.post('/api/auth/token/', {'username': 'recepcion_test', 'password': 'mala'}, format='json')
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_sin_token_responde_401(self):
        self.assertEqual(self.client.get('/api/tutores/').status_code, status.HTTP_401_UNAUTHORIZED)

    def test_mascotas_ya_no_son_publicas(self):
        self.assertEqual(self.client.get('/api/mascotas/').status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_revoca_refresh(self):
        datos = self.token('recepcion_test')
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {datos['access']}")
        r = self.client.post('/api/auth/logout/', {'refresh': datos['refresh']}, format='json')
        self.assertEqual(r.status_code, status.HTTP_205_RESET_CONTENT)
        r = self.client.post('/api/auth/token/refresh/', {'refresh': datos['refresh']}, format='json')
        self.assertEqual(r.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_raiz_de_la_api_con_token(self):
        self.autenticar('recepcion_test')
        self.assertEqual(self.client.get('/api/').status_code, 200)

    def test_documentacion_swagger_se_genera(self):
        self.assertEqual(self.client.get('/api/docs.json').status_code, 200)

    def test_me_devuelve_permisos(self):
        self.autenticar('vet_test')
        r = self.client.get('/api/auth/me/')
        self.assertEqual(r.status_code, 200)
        self.assertIn('clinica.view_fichaclinica', r.json()['permisos'])


class AutorizacionTest(BaseAPITest):
    def test_recepcion_no_ve_fichas_clinicas(self):
        self.autenticar('recepcion_test')
        self.assertEqual(self.client.get('/api/fichas/').status_code, status.HTTP_403_FORBIDDEN)

    def test_veterinario_no_puede_borrar_tutores(self):
        tutor = Tutor.objects.create(rut='11111111-1', nombre_completo='Ana', telefono='1',
                                     email='a@a.cl', direccion='X')
        self.autenticar('vet_test')
        self.assertEqual(self.client.delete(f'/api/tutores/{tutor.id}/').status_code, status.HTTP_403_FORBIDDEN)


class AdjuntoFichaTest(BaseAPITest):
    def setUp(self):
        super().setUp()
        from .models import FichaClinica, Mascota, Veterinario
        tutor = Tutor.objects.create(rut='11111111-1', nombre_completo='Ana', telefono='1', email='a@a.cl', direccion='X')
        mascota = Mascota.objects.create(tutor=tutor, nombre='Thor', raza='X', fecha_nacimiento='2022-01-01', peso_kg=10)
        vet = Veterinario.objects.create(rut='12345678-5', nombre_completo='Camila', especialidad='G', email='c@c.cl', telefono='1')
        self.ficha = FichaClinica.objects.create(mascota=mascota, veterinario=vet, anamnesis='a', diagnostico='d', tratamiento='t')

    def subir(self, nombre, contenido):
        from django.core.files.uploadedfile import SimpleUploadedFile
        archivo = SimpleUploadedFile(nombre, contenido, content_type='application/pdf')
        return self.client.post(f'/api/fichas/{self.ficha.id}/adjunto/', {'archivo_adjunto': archivo}, format='multipart')

    def test_sube_pdf_valido(self):
        self.autenticar('vet_test')
        r = self.subir('examen.pdf', b'%PDF-1.4 contenido de prueba')
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(r.json()['archivo_adjunto'])

    def test_rechaza_archivo_disfrazado(self):
        self.autenticar('vet_test')
        r = self.subir('examen.pdf', b'MZ esto es un ejecutable')
        self.assertEqual(r.status_code, 400)

    def test_rechaza_extension_no_permitida(self):
        self.autenticar('vet_test')
        r = self.subir('script.exe', b'%PDF-1.4')
        self.assertEqual(r.status_code, 400)


class CrudTutorTest(BaseAPITest):
    def test_crud_completo(self):
        self.autenticar('recepcion_test')
        datos = {'rut': '12.345.678-5', 'nombre_completo': 'Pedro Pérez', 'telefono': '+56911112222',
                 'email': 'pedro@correo.cl', 'direccion': 'Temuco'}
        r = self.client.post('/api/tutores/', datos, format='json')
        self.assertEqual(r.status_code, status.HTTP_201_CREATED, r.content)
        tutor_id = r.json()['id']
        self.assertEqual(Tutor.objects.get(pk=tutor_id).rut, '12345678-5')

        self.assertEqual(self.client.get(f'/api/tutores/{tutor_id}/').status_code, 200)
        r = self.client.patch(f'/api/tutores/{tutor_id}/', {'telefono': '+56933334444'}, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(Tutor.objects.get(pk=tutor_id).telefono, '+56933334444')

        self.assertEqual(self.client.delete(f'/api/tutores/{tutor_id}/').status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Tutor.objects.filter(pk=tutor_id).exists())

    def test_rut_invalido_responde_400(self):
        self.autenticar('recepcion_test')
        r = self.client.post('/api/tutores/', {'rut': '12345678-0', 'nombre_completo': 'X', 'telefono': '1',
                                               'email': 'x@x.cl', 'direccion': 'X'}, format='json')
        self.assertEqual(r.status_code, status.HTTP_400_BAD_REQUEST)


@override_settings(API_GATEWAY_SECRET='secreto-de-prueba')
class ApiGatewayMiddlewareTest(BaseAPITest):
    def test_acceso_directo_bloqueado(self):
        self.autenticar('recepcion_test')
        r = self.client.get('/api/tutores/', HTTP_X_ORIGIN_VERIFY='secreto-de-prueba')
        self.assertEqual(r.status_code, 200)
        r = self.client.get('/api/tutores/')
        self.assertEqual(r.status_code, 403)

    def test_health_no_requiere_encabezado(self):
        self.assertEqual(self.client.get('/api/health/').status_code, 200)
