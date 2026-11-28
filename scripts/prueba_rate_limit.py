#!/usr/bin/env python3
"""Evidencia de la Actividad 4: envía muchas solicitudes a API Gateway y cuenta
cuántas se aceptan (200) y cuántas se rechazan por throttling (429).

Solo usa la biblioteca estándar de Python.

Ejemplos:
  python3 prueba_rate_limit.py https://abc123.execute-api.us-east-1.amazonaws.com/prod/api/health/
  python3 prueba_rate_limit.py URL --total 40 --concurrencia 20
  python3 prueba_rate_limit.py URL --token "$ACCESS"          (endpoint protegido con JWT)
  python3 prueba_rate_limit.py http://IP_EC2/api/tutores/     (acceso directo -> 403 por X-Origin-Verify)
"""
import argparse
import time
import urllib.error
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor


def solicitar(url, token, numero):
    peticion = urllib.request.Request(url, headers={'User-Agent': 'prueba-rate-limit'})
    if token:
        peticion.add_header('Authorization', f'Bearer {token}')
    inicio = time.perf_counter()
    try:
        with urllib.request.urlopen(peticion, timeout=15) as respuesta:
            codigo = respuesta.status
    except urllib.error.HTTPError as error:
        codigo = error.code
    except Exception as error:  # timeout, DNS, conexión rechazada
        codigo = type(error).__name__
    return numero, codigo, (time.perf_counter() - inicio) * 1000


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('url')
    parser.add_argument('--total', type=int, default=30, help='cantidad de solicitudes (30 por defecto)')
    parser.add_argument('--concurrencia', type=int, default=15, help='solicitudes simultáneas (15 por defecto)')
    parser.add_argument('--token', help='token JWT de acceso (opcional)')
    args = parser.parse_args()

    print(f'Enviando {args.total} solicitudes ({args.concurrencia} en paralelo) a {args.url}\n')
    inicio = time.perf_counter()
    with ThreadPoolExecutor(max_workers=args.concurrencia) as pool:
        resultados = list(pool.map(lambda n: solicitar(args.url, args.token, n), range(1, args.total + 1)))
    duracion = time.perf_counter() - inicio

    for numero, codigo, ms in sorted(resultados):
        marca = 'OK       ' if codigo == 200 else 'THROTTLED' if codigo == 429 else 'OTRO     '
        print(f'#{numero:03d}  {marca}  HTTP {codigo}  {ms:7.1f} ms')

    conteo = Counter(codigo for _, codigo, _ in resultados)
    print('\nResumen')
    print(f'  Duración total      : {duracion:.2f} s  ({args.total / duracion:.1f} solicitudes/s)')
    for codigo, cantidad in sorted(conteo.items(), key=lambda x: str(x[0])):
        print(f'  HTTP {codigo:<14}: {cantidad}')
    if conteo.get(429):
        print('\n=> El límite se aplicó: API Gateway respondió 429 Too Many Requests.')
    else:
        print('\n=> No hubo 429. Aumente --total/--concurrencia o revise el throttling de la etapa.')


if __name__ == '__main__':
    main()
