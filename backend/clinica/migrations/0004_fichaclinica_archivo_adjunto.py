import clinica.models
import django.core.validators
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('clinica', '0003_horario_profesional'),
    ]

    operations = [
        migrations.AddField(
            model_name='fichaclinica',
            name='archivo_adjunto',
            field=models.FileField(
                blank=True,
                upload_to=clinica.models.ruta_adjunto_ficha,
                validators=[
                    django.core.validators.FileExtensionValidator(['pdf', 'jpg', 'jpeg', 'png']),
                    clinica.models.validar_tamano_adjunto,
                ],
                verbose_name='Examen o documento adjunto (S3)',
            ),
        ),
    ]
