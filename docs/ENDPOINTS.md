# Endpoints de la API PetCare (v2)

Base en producción: `https://ID_API.execute-api.us-east-1.amazonaws.com/prod`
Todas las respuestas son JSON. Salvo que se indique, se requiere `Authorization: Bearer <access>`.

## Autenticación (JWT)

| Método | Ruta | Cuerpo | Respuesta |
|---|---|---|---|
| POST | `/api/auth/token/` | `{"username","password"}` | 200 `{"access","refresh"}` · 401 credenciales inválidas · 429 más de 10/min |
| POST | `/api/auth/token/refresh/` | `{"refresh"}` | 200 `{"access","refresh"}` (rotación) · 401 token revocado/expirado |
| POST | `/api/auth/token/verify/` | `{"token"}` | 200 válido · 401 inválido |
| POST | `/api/auth/logout/` | `{"refresh"}` | 205 (refresh a la lista negra) |
| GET | `/api/auth/me/` | — | 200 usuario, grupos y permisos |

## Entidades (CRUD completo)

| Recurso | Ruta | Métodos | Permiso requerido |
|---|---|---|---|
| Tutores | `/api/tutores/`, `/api/tutores/{id}/` | GET, POST, PUT, PATCH, DELETE | `clinica.<acción>_tutor` |
| Mascotas | `/api/mascotas/…` | GET, POST, PUT, PATCH, DELETE | `clinica.<acción>_mascota` |
| Veterinarios | `/api/veterinarios/…` | GET, POST, PUT, PATCH, DELETE | `clinica.<acción>_veterinario` |
| Citas | `/api/citas/…` | GET, POST, PUT, PATCH, DELETE | `clinica.<acción>_citamedica` |
| Disponibilidad | `/api/citas/disponibilidad/?veterinario_id=1&fecha=AAAA-MM-DD` | GET | `view_citamedica` |
| Fichas clínicas | `/api/fichas/…` | GET, POST, PUT, PATCH, DELETE | `clinica.<acción>_fichaclinica` |
| Adjunto de ficha (S3) | `/api/fichas/{id}/adjunto/` | POST multipart `archivo_adjunto` | `add_fichaclinica` |
| Recordatorios | `/api/recordatorios/…` | GET, POST, PUT, PATCH, DELETE | `clinica.<acción>_recordatoriopreventivo` |

Relaciones: Tutor 1─N Mascota 1─N Cita N─1 Veterinario; Ficha N─1 Mascota, N─1 Veterinario, 1─1 Cita; Recordatorio N─1 Mascota; Veterinario 1─N Horario.

## Utilidades

| Método | Ruta | Auth | Uso |
|---|---|---|---|
| GET | `/api/health/` | No | Estado de la API y de la conexión a RDS (prueba del rate limit) |
| GET | `/api/resumen/` | Sí | Contadores para el panel de inicio |
| GET | `/api/recursos/` | Sí | Archivos de `publico/` en S3 con URL prefirmadas |
| GET | `/api/docs/` · `/api/docs.json` | No | Swagger / OpenAPI |

## Códigos HTTP usados

| Código | Cuándo |
|---|---|
| 200 / 201 / 204 / 205 | Lectura o actualización / creación / eliminación / logout |
| 400 | Validación: RUT inválido, fecha futura, peso ≤ 0, choque de agenda, archivo no permitido |
| 401 | Sin token, token expirado o revocado |
| 403 | Sin permiso para el modelo (ej. recepción → fichas) o acceso directo a la EC2 sin pasar por API Gateway |
| 404 | Registro inexistente |
| 429 | Límite superado (API Gateway: `{"message":"Too Many Requests"}`; DRF: `{"detail":"…"}`) |

## Ejemplos

```bash
curl -X POST $API/api/auth/token/ -H "Content-Type: application/json" -d '{"username":"veterinario","password":"***"}'
curl $API/api/citas/disponibilidad/?veterinario_id=1\&fecha=2026-12-01 -H "Authorization: Bearer $ACCESS"
curl -X POST $API/api/fichas/3/adjunto/ -H "Authorization: Bearer $ACCESS" -F "archivo_adjunto=@hemograma.pdf"
```
