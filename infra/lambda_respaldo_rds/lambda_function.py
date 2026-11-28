"""Lambda de respaldo de RDS cada 7 horas (ampliación de la Actividad 8).

Disparador: Amazon EventBridge Scheduler con la expresión  rate(7 hours).
Qué hace:
  1. Crea un snapshot MANUAL de la instancia RDS (petcare-auto-AAAAMMDD-HHMM).
  2. Borra los snapshots creados por esta Lambda que excedan RETENER (los más antiguos).
  3. Publica el resultado en Amazon SNS (correo de alerta), tanto si funciona como si falla.

No reemplaza los respaldos automáticos nativos de RDS (ventana diaria + logs de
transacciones para point-in-time recovery). Es un complemento con otra periodicidad.

Variables de entorno:
  DB_INSTANCE_ID   identificador de la instancia RDS (ej: petcare-db)
  SNS_TOPIC_ARN    tópico SNS para notificar (opcional)
  RETENER          cantidad de snapshots propios a conservar (por defecto 8 ≈ 56 horas)
"""
import os
from datetime import datetime, timezone

import boto3

rds = boto3.client('rds')
sns = boto3.client('sns')

PREFIJO = 'petcare-auto-'


def notificar(asunto, mensaje):
    topico = os.environ.get('SNS_TOPIC_ARN')
    if topico:
        sns.publish(TopicArn=topico, Subject=asunto[:100], Message=mensaje)


def limpiar_antiguos(instancia, retener):
    snaps = rds.describe_db_snapshots(DBInstanceIdentifier=instancia, SnapshotType='manual')['DBSnapshots']
    propios = sorted(
        (s for s in snaps if s['DBSnapshotIdentifier'].startswith(PREFIJO) and 'SnapshotCreateTime' in s),
        key=lambda s: s['SnapshotCreateTime'],
        reverse=True,
    )
    borrados = []
    for snap in propios[retener:]:
        rds.delete_db_snapshot(DBSnapshotIdentifier=snap['DBSnapshotIdentifier'])
        borrados.append(snap['DBSnapshotIdentifier'])
    return borrados


def lambda_handler(event, context):
    instancia = os.environ['DB_INSTANCE_ID']
    retener = int(os.environ.get('RETENER', '8'))
    nombre = PREFIJO + datetime.now(timezone.utc).strftime('%Y%m%d-%H%M')
    try:
        rds.create_db_snapshot(
            DBInstanceIdentifier=instancia,
            DBSnapshotIdentifier=nombre,
            Tags=[{'Key': 'creado-por', 'Value': 'lambda-respaldo-7h'}],
        )
        borrados = limpiar_antiguos(instancia, retener)
        mensaje = (f'Snapshot {nombre} solicitado para {instancia}.\n'
                   f'Snapshots antiguos eliminados: {", ".join(borrados) or "ninguno"}.')
        notificar('PetCare: respaldo RDS iniciado', mensaje)
        print(mensaje)
        return {'ok': True, 'snapshot': nombre, 'eliminados': borrados}
    except Exception as error:  # se notifica cualquier fallo y se relanza para que quede en CloudWatch
        notificar('PetCare: ERROR en respaldo RDS', f'No se pudo respaldar {instancia}: {error}')
        raise
