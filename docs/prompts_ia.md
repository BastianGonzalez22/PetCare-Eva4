# Registro de Apoyo de Herramientas de Inteligencia Artificial (`prompts_ia.md`)
 
* **Estudiante:** Bastián Marcelo González Moya
* **Asignatura:** Desarrollo Backend - Evaluaciones N°3 y N°4
* **Proyecto:** Proyecto 1 - Sistema de Gestión de Citas y Fichas Médicas para Veterinaria (PetCare)
* **Herramientas de IA utilizadas:** Claude (Anthropic) y Gemini (Google)
---
 
## 1. Modelado de Datos, Regla Anti-Solapamiento y Validación de RUT (gemini)
* **Consulta realizada:** *"Diseñar los modelos en Django para el caso PetCare (Tutor, Mascota, Veterinario, CitaMedica, FichaClinica y RecordatorioPreventivo) conectados a PostgreSQL, incluyendo validación de RUT chileno con algoritmo Módulo 11 y bloqueo de solapamiento de horarios por médico."*
* **Apoyo recibido:** Estructura de los 6 modelos del dominio, función `validar_rut_chileno` con cálculo Módulo 11, validación en el método `clean()` de `CitaMedica` y creación automática de recordatorio a 30 días en `FichaClinica.save()`.
* **Qué verifiqué yo:** Comprobé la creación de las tablas en PostgreSQL mediante `pgAdmin 4`, probé el rechazo de RUTs con dígito verificador incorrecto y verifiqué que el sistema impida agendar dos citas al mismo médico en la misma fecha y bloque horario.
---
 
## 2. Seguridad por Roles, Sesiones y Permisos en Django REST Framework (gemini)
* **Consulta realizada:** *"Implementar roles Veterinario y Recepción con grupos de Django, aplicando permisos tanto en las vistas web como en los ViewSets de la API REST, ocultando enlaces del menú según el rol y cambiando el cierre de sesión a petición POST con CSRF."*
* **Apoyo recibido:** Clase `StrictDjangoModelPermissions` que exige el permiso `view_` en peticiones `GET`, comando `crear_roles`, decoradores `@permission_required` en `clinica/views.py`, directivas `{% if perms.clinica... %}` en `base.html` y formulario `POST` para `/logout/`.
* **Qué verifiqué yo:** Inicié sesión con la cuenta `recepcion` (`Rec2026!`) y comprobé que no aparece el módulo de Fichas Clínicas en el menú lateral y que al intentar entrar por URL a `/fichas/` o `/api/fichas/` el servidor bloquea el acceso con código `403 Forbidden`.
---
 
## 3. Personalización del Django Admin con Templates y Enmascaramiento Asíncrono (gemini)
* **Consulta realizada:** *"Personalizar el panel de Django Admin con templates propios (base_site.html e index.html) que muestren tarjetas de resumen calculadas con un template tag, y construir las vistas frontend consumiendo la API con Fetch."*
* **Apoyo recibido:** Creación del template tag `obtener_metricas_admin` en `clinica/templatetags/petcare_tags.py`, plantillas `templates/admin/base_site.html` y `templates/admin/index.html`, y grilla dinámica de disponibilidad horaria en `agenda.html`.
* **Qué verifiqué yo:** Verifiqué que el panel `/admin/` muestre en la parte superior las tarjetas con las citas programadas del día, recordatorios atrasados y total de mascotas, manteniendo los estilos activos con `WhiteNoise`.
---
 
## 4. Revisión técnica y corrección de errores (Claude)
* **Consulta realizada:** *"Revisa mi proyecto contra la rúbrica de la EVA 3 y dime qué falta."*
* **Apoyo recibido:** Revisión del código con una lista de pendientes por criterio. Detectó que `cargar_demo` fallaba por un RUT con dígito verificador incorrecto y que los `permission_classes = [IsAuthenticated]` de cada ViewSet anulaban los permisos por rol de la API.
* **Qué verifiqué yo:** Corregí el RUT del demo, eliminé las líneas `permission_classes` de `views.py` y comprobé con la cuenta `recepcion` que `/api/fichas/` responde 403.
---
 
## 5. Refinamiento de Interfaz Responsiva y Validación de Fechas en Recordatorios (gemini)
* **Consulta realizada:** *"Optimizar la barra lateral con menú hamburguesa para dispositivos móviles, incorporar la lectura dinámica del token CSRF mediante getCookie en las peticiones asíncronas y configurar la validación de fechas mínimas para programar recordatorios hacia el futuro."*
* **Apoyo recibido:** Ajustes de CSS en `base.html` para ocultar la barra lateral en pantallas pequeñas, botón hamburguesa interactivo con fondo translúcido, mejora en la función `apiFetch` y configuración del atributo `min` en JavaScript para restringir fechas pasadas en el módulo de vacunación.
* **Qué verifiqué yo:** Probé la visualización responsiva desde dispositivos móviles comprobando que el menú se despliega correctamente de forma flotante, validé que las tarjetas mantengan sus sombras y bordes limpios, y confirmé que el calendario bloquea la selección de días anteriores al actual.
---
 
## 6. Despliegue en AWS EC2 con Nginx como proxy inverso (Claude)
* **Consulta realizada:** *"¿Por qué mi página necesita el puerto 8000 en la dirección si en otro trabajo bastaba con la IP? ¿Conviene cambiarlo a Nginx y cómo se haría?"*
* **Apoyo recibido:** Explicación de que los navegadores usan el puerto 80 por defecto y que gunicorn escucha en el 8000. Guía paso a paso para abrir el puerto 80 en el Security Group, comprobar que el puerto estuviera libre con `ss -tlnp`, instalar Nginx, crear el archivo de configuración como proxy inverso hacia `127.0.0.1:8000`, validarlo con `nginx -t` y habilitarlo con `systemctl enable`.
* **Qué verifiqué yo:** Ejecuté `sudo ss -tlnp | grep :80` y confirmé que solo gunicorn escuchaba en el puerto 8000 y que el 80 estaba libre. Instalé y configuré Nginx, y comprobé que la aplicación abre desde el navegador usando solo la IP pública, sin el puerto.
---
 
## 7. Revisión final del proyecto contra la rúbrica (Claude)
* **Consulta realizada:** *"Revisa todo mi proyecto en base a las bases y la rúbrica de la EVA 3 y dime qué cumplo al 100%."*
* **Apoyo recibido:** Revisión del código completo y ejecución de pruebas locales (validación de RUT, anti-solapamiento de citas, cierre de cita y recordatorio automático desde la ficha, permisos por rol en la API y acceso a todas las páginas y al Django Admin). Además detectó que, al ajustar el menú responsivo de `base.html`, se habían eliminado las clases CSS `.card-pro` y `.kpi-box`, que se siguen usando en varias plantillas.
* **Qué verifiqué yo:** Restauré las reglas CSS `.card-pro`, `.kpi-box` y `.kpi-box:hover` en `base.html`.

## 8. Corrección de errores 500 y mejoras de interfaz (Claude)
* **Consulta realizada:** *"Revisa mi proyecto contra la rúbrica y arregla los errores; muestra los errores de la API sin formato JSON y los RUT con puntos."*
* **Apoyo recibido:** Detección de dos errores 500 (RUT duplicado en otro formato desde la API y cita sin veterinario en el Admin). Se sugirió un mixin `ErroresModeloMixin` en `views.py`, el uso de `veterinario_id` en `CitaMedica.clean()`, la limpieza de mensajes en `apiFetch` (`base.html`) y la función `formatearRut`. También ayudó a diagnosticar el error `No module named 'drf_yasg'` en el servidor.
* **Qué verifiqué yo:** Probé el RUT repetido en el sitio y vi el mensaje "Ya existe Tutor con este RUT.". Comprobé los RUT con puntos en las tablas y agregué `drf-yasg==1.21.18` a `requirements.txt` tras instalarlo en el servidor.

---

## 9. Revisión contra la rúbrica y validaciones de datos (Claude)
* **Consulta realizada:** *"Revisa todo mi proyecto contra el enunciado y la rúbrica de la EVA 3 y dime qué falta para cumplir al 100%."*
* **Apoyo recibido:** Revisión del repositorio levantándolo con PostgreSQL y probando migraciones, páginas por rol, API y Django Admin. Detectó que la API aceptaba mascotas con fecha de nacimiento futura o peso menor o igual a 0, citas en fechas pasadas y fichas clínicas asociadas a la cita de otra mascota. Propuso un método `clean()` en `Mascota` y `FichaClinica`, la regla de fecha pasada en `CitaMedica.clean()` y los `validate()` correspondientes en los serializadores.
* **Qué verifiqué yo:** Probé en el sitio que se rechace una mascota con peso 0 o fecha futura, una cita con fecha de ayer y una ficha con la cita de otra mascota. Comprobé que seguir cerrando citas antiguas al emitir una ficha sigue funcionando.

---

## 10. Disponibilidad por profesional y regla de mascota sin doble cita (Claude)
* **Consulta realizada:** *"Hay que cumplir la disponibilidad por profesional del enunciado; ayúdame a arreglarlo en pasos cortos. Además, ¿se puede agendar la misma mascota a la misma hora con distintos doctores?"*
* **Apoyo recibido:** Nuevo modelo `HorarioProfesional` (día de la semana, hora de inicio y término) con su migración y una migración de datos que da un horario inicial a los veterinarios existentes. Función `bloque_en_horario()` usada en `CitaMedica.clean()` y en el endpoint `disponibilidad`, inline de horarios en el Django Admin, permisos de lectura en `crear_roles`, grilla de `agenda.html` con estado "No atiende" y panel semanal basado en la API. Además, una regla para impedir dos citas activas de la misma mascota en el mismo día y bloque, aunque sean con distintos veterinarios.
* **Qué verifiqué yo:** Probé que un domingo todos los bloques salgan como no disponibles, que una cita fuera del horario sea rechazada, que el panel semanal indique "No atiende este día" y que el sistema rechace agendar a Bangi dos veces a la misma hora con distintos doctores.

---

## 11. Edición de fichas y recordatorios desde la interfaz web (Claude)
* **Consulta realizada:** *"Agrega el botón de editar en fichas y en recordatorios para que el CRUD quede completo en la web."*
* **Apoyo recibido:** Botón de edición en `fichas.html` y `recordatorios.html` que reutiliza el formulario existente y envía un `PATCH` a la API, con botón de cancelar edición. En fichas se bloquean la mascota y la cita al editar para no romper la integridad de los datos.
* **Qué verifiqué yo:** Edité una ficha y un recordatorio desde la web, comprobé que los cambios se guardan y que después se pueden seguir creando registros nuevos sin errores.
---
---

# Evaluación 4 — Recomendaciones de seguridad obtenidas con IA, contrastadas con documentación oficial

> Herramienta: Claude (Anthropic). Consulta base: *"Con mi proyecto de la Eva 3 y la pauta de la Eva 4, adapta el proyecto para cumplir todo lo que pide y la arquitectura de la imagen (EC2 frontend/backend, RDS, S3, API Gateway, Lambda, SNS)."*
> Para cada recomendación se indica la fuente oficial con la que se contrastó y la decisión (aplicada / descartada). En **"Qué verifiqué yo"** se indican las pruebas propias y el número de evidencia del informe técnico.

## R1. Autenticación JWT con tokens de vida corta, rotación y lista negra — APLICADA
* **Recomendación de la IA:** reemplazar `SessionAuthentication` + `BasicAuthentication` por `djangorestframework-simplejwt`, access de 15 min, refresh con rotación y `token_blacklist` para que el logout invalide el token.
* **Contraste:** documentación de *Simple JWT* (settings `ROTATE_REFRESH_TOKENS`, `BLACKLIST_AFTER_ROTATION`, app `token_blacklist`) y DRF *Authentication*. BasicAuthentication envía usuario y clave en cada solicitud (solo Base64, no cifrado), por eso se retiró.
* **Aplicación:** `SIMPLE_JWT` en `settings.py`; vistas `/api/auth/token/`, `/refresh/`, `/logout/`.
* **Qué verifiqué yo:** una solicitud a `/api/tutores/` sin token responde **401** (E04) y el login entrega los tokens access y refresh (E05). Desde el frontend en AWS, el login y las operaciones CRUD funcionan con el token (E27).

## R2. Hash de contraseñas con Argon2id — APLICADA
* **Recomendación de la IA:** poner `Argon2PasswordHasher` primero en `PASSWORD_HASHERS` y mantener PBKDF2 para migrar usuarios antiguos; agregar `AUTH_PASSWORD_VALIDATORS` (faltaban en la Eva 3).
* **Contraste:** Django docs *"Password management in Django"* (Argon2 es el algoritmo recomendado; requiere `argon2-cffi`; los hashes antiguos se actualizan al iniciar sesión) y OWASP *Password Storage Cheat Sheet* (Argon2id como primera opción).
* **Qué verifiqué yo:** el comando `python manage.py ver_hash` muestra hashes con el formato `argon2$argon2id$v=19$m=102400,t=2,p=8$...`, en local (E03) y en la base de RDS (E20). La configuración de `PASSWORD_HASHERS` está en E09.

## R3. Usar HTTP API de API Gateway por ser más barata — DESCARTADA
* **Alternativa planteada por la IA:** HTTP API cuesta menos y también permite throttling por etapa/ruta, por lo que podía servir.
* **Contraste:** AWS docs *"Choose between REST APIs and HTTP APIs"*: REST API ofrece API keys, *usage plans* (throttling por cliente), validación de solicitudes e integración con **AWS WAF**; HTTP API no integra WAF.
* **Decisión:** se usa **REST API** porque permite demostrar throttling a nivel de etapa (rate 2 / burst 5), usage plans y, si se requiere, asociar AWS WAF. El costo no es relevante en el laboratorio.
* **Qué verifiqué yo:** configuré la etapa `prod` con tasa 2 y ráfaga 5 (E23). El script `scripts/prueba_rate_limit.py` envió 30 solicitudes seguidas: **21 respondieron 200 y 9 respondieron 429** (E24).

## R4. Guardar el JWT en localStorage — DESCARTADA (se aplicó una alternativa)
* **Alternativa analizada con la IA (patrón común en tutoriales):** guardar access y refresh en `localStorage`.
* **Contraste:** OWASP *HTML5 Security Cheat Sheet* / *JWT Cheat Sheet*: lo que está en `localStorage` es accesible por cualquier script, por lo que un XSS podría robar el token.
* **Decisión:** el access token vive solo en memoria y el refresh en `sessionStorage` (se borra al cerrar la pestaña), con vida corta y rotación. Además se agregó una CSP estricta en Nginx para reducir el riesgo de XSS.

## R5. Secreto compartido entre API Gateway y el backend — APLICADA
* **Recomendación de la IA:** como API Gateway no tiene IP fija y el Security Group del backend debe aceptar el puerto 80, agregar un encabezado `X-Origin-Verify` en la integración y rechazar en Django las llamadas a `/api/` sin ese valor; así no se puede evitar el rate limit llamando directo a la EC2.
* **Contraste:** AWS docs *"Set up request and response data mappings"* (mapear encabezados con valores estáticos en la integración) y la pauta ("debe demostrar el rate limit, no solo el acceso a una URL directa a EC2").
* **Qué verifiqué yo:** una llamada directa a la EC2 backend responde **403** "Acceso permitido solo a través de API Gateway" (E25); el mismo servicio a través de API Gateway responde **200** (E22).

## R6. TLS hacia RDS y cifrado en reposo — APLICADA
* **Recomendación de la IA:** crear la instancia con *Encryption enabled* y conectar con `sslmode=verify-full` usando `global-bundle.pem`.
* **Contraste:** AWS docs *"Using SSL with a PostgreSQL DB instance"*: `rds.force_ssl` viene en 1 por defecto desde PostgreSQL 15; *"Encrypting Amazon RDS resources"*: el cifrado solo se elige al crear (o restaurando un snapshot copiado con cifrado).
* **Qué verifiqué yo:** la instancia muestra el cifrado activo con la clave KMS `aws/rds` (E16). Django se conecta con `sslmode=verify-full` y el endpoint `/api/health/` responde `base_datos: ok` (E18); con ese modo, si la conexión no fuera TLS o el certificado no correspondiera a RDS, Django no podría conectarse.

## R7. Correcciones detectadas en la revisión del código de la Eva 3
* `REST_FRAMEWORK` estaba definido **dos veces** en `settings.py`: el segundo bloque borraba la autenticación y los permisos por defecto.
* `generar_backup_api` tenía una clave fija en el código (`?key=...` por GET) y devolvía toda la base de datos, incluidas fichas clínicas → **eliminado**; los respaldos ahora son snapshots de RDS.
* `MascotaViewSet` permitía `list/retrieve` con `AllowAny` → datos de mascotas y tutores visibles sin autenticación → **eliminado**.
* `CORS_ALLOW_ALL_ORIGINS = True` y `CorsMiddleware` al final de la lista → **restringido** al origen del frontend y movido al inicio.
* Contraseñas demo escritas en `cargar_demo.py` y en el README → ahora se leen de variables de entorno.
* **Qué verifiqué yo:** estos problemas se eliminaron antes del análisis, por lo que no aparecieron en SonarQube ni en ZAP. Sin embargo, SonarQube detectó un problema del mismo tipo que la clave fija del respaldo: una `SECRET_KEY` escrita en `settings.py` (bloqueador, CWE-798), que corregí (E40, E41, E41b). Esto confirma que las credenciales escritas en el código eran un patrón que había que eliminar del proyecto.
