from rest_framework import serializers
from django.core.exceptions import ValidationError as DjangoValidationError
from .models import Tutor, Mascota, Veterinario, CitaMedica, FichaClinica, RecordatorioPreventivo

# Serializador de Tutores con conteo de mascotas asociadas
class TutorSerializer(serializers.ModelSerializer):
    total_mascotas = serializers.IntegerField(source='mascotas.count', read_only=True)

    class Meta:
        model = Tutor
        fields = '__all__'


# Serializador de Mascotas incluyendo datos de lectura del Tutor
class MascotaSerializer(serializers.ModelSerializer):
    tutor_nombre = serializers.CharField(source='tutor.nombre_completo', read_only=True)
    tutor_rut = serializers.CharField(source='tutor.rut', read_only=True)
    especie_display = serializers.CharField(source='get_especie_display', read_only=True)

    class Meta:
        model = Mascota
        fields = '__all__'

    def validate(self, data):
        instancia = Mascota(**data)
        try:
            instancia.clean()
        except DjangoValidationError as e:
            raise serializers.ValidationError(e.message_dict if hasattr(e, 'error_dict') else e.messages)
        return data

# Serializador de Profesionales Veterinarios
class VeterinarioSerializer(serializers.ModelSerializer):
    class Meta:
        model = Veterinario
        fields = '__all__'


# Serializador de Citas Médicas: conecta la validación anti-solapamiento del modelo con la API
class CitaMedicaSerializer(serializers.ModelSerializer):
    mascota_nombre = serializers.CharField(source='mascota.nombre', read_only=True)
    tutor_nombre = serializers.CharField(source='mascota.tutor.nombre_completo', read_only=True)
    veterinario_nombre = serializers.CharField(source='veterinario.nombre_completo', read_only=True)
    bloque_display = serializers.CharField(source='get_bloque_horario_display', read_only=True)

    class Meta:
        model = CitaMedica
        fields = '__all__'

    def validate(self, data):
        instancia = CitaMedica(**data)
        if self.instance:
            instancia.pk = self.instance.pk
        try:
            instancia.clean() # Ejecuta la validación de choques de horario
        except DjangoValidationError as e:
            raise serializers.ValidationError({'detalle_agenda': e.messages})
        return data


# Serializador de Fichas Clínicas con formato de fecha legible
class FichaClinicaSerializer(serializers.ModelSerializer):
    mascota_nombre = serializers.CharField(source='mascota.nombre', read_only=True)
    tutor_nombre = serializers.CharField(source='mascota.tutor.nombre_completo', read_only=True)
    veterinario_nombre = serializers.CharField(source='veterinario.nombre_completo', read_only=True)
    fecha_formateada = serializers.DateTimeField(source='fecha_atencion', format='%d/%m/%Y %H:%M', read_only=True)

    class Meta:
        model = FichaClinica
        fields = '__all__'
        # El archivo se sube en POST /api/fichas/{id}/adjunto/ (multipart); aquí solo se lee la URL prefirmada
        read_only_fields = ['archivo_adjunto']

    def validate(self, data):
        instancia = FichaClinica(**data)
        try:
            instancia.clean()
        except DjangoValidationError as e:
            raise serializers.ValidationError({'cita': e.messages})
        return data

# Serializador de Recordatorios Preventivos incluyendo el nivel de alerta calculado
class RecordatorioPreventivoSerializer(serializers.ModelSerializer):
    mascota_nombre = serializers.CharField(source='mascota.nombre', read_only=True)
    tutor_nombre = serializers.CharField(source='mascota.tutor.nombre_completo', read_only=True)
    tutor_telefono = serializers.CharField(source='mascota.tutor.telefono', read_only=True)
    tutor_email = serializers.CharField(source='mascota.tutor.email', read_only=True)
    tipo_display = serializers.CharField(source='get_tipo_display', read_only=True)
    nivel_alerta = serializers.ReadOnlyField()

    class Meta:
        model = RecordatorioPreventivo
        fields = '__all__'

# Datos del usuario autenticado y sus permisos (el frontend arma el menú con esto)
class UsuarioActualSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    username = serializers.CharField()
    nombre = serializers.SerializerMethodField()
    es_admin = serializers.BooleanField(source='is_superuser')
    es_staff = serializers.BooleanField(source='is_staff')   # muestra el botón Panel Django Admin
    grupos = serializers.SerializerMethodField()
    permisos = serializers.SerializerMethodField()

    def get_nombre(self, user):
        return user.get_full_name() or user.username

    def get_grupos(self, user):
        return list(user.groups.values_list('name', flat=True))

    def get_permisos(self, user):
        return sorted(p for p in user.get_all_permissions() if p.startswith('clinica.'))


# Subida del examen adjunto de una ficha clínica a Amazon S3
class AdjuntoFichaSerializer(serializers.ModelSerializer):
    class Meta:
        model = FichaClinica
        fields = ['archivo_adjunto']
        # El campo se genera desde el modelo para conservar sus validadores (extensión y 5 MB)
        extra_kwargs = {'archivo_adjunto': {'required': True, 'allow_null': False}}

    # Firmas (magic bytes) de los formatos permitidos: la extensión sola se puede falsificar
    FIRMAS_PERMITIDAS = (b'%PDF', b'\x89PNG', b'\xff\xd8\xff')

    def validate_archivo_adjunto(self, archivo):
        if archivo:
            cabecera = archivo.read(8)
            archivo.seek(0)
            if not cabecera.startswith(self.FIRMAS_PERMITIDAS):
                raise serializers.ValidationError("El contenido del archivo no corresponde a un PDF, PNG o JPG.")
        return archivo

