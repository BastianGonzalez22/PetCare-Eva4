// Cliente HTTP de la API PetCare con autenticación JWT.
//
// Decisión de seguridad: el token de ACCESO vive solo en memoria (variable JS),
// así no queda persistido en el navegador. El token de REFRESCO se guarda en
// sessionStorage (se borra al cerrar la pestaña) para no pedir login en cada recarga.
// Ambos viajan en el encabezado Authorization, nunca en la URL.

const BASE = ((window.PETCARE_CONFIG && window.PETCARE_CONFIG.API_URL) || '').replace(/\/$/, '');
const CLAVE_REFRESH = 'petcare_refresh';

let accessToken = null;
let alExpirarSesion = () => {};

export const apiBase = BASE;

export function onSesionExpirada(fn) {
  alExpirarSesion = fn;
}

export function haySesionGuardada() {
  return !!sessionStorage.getItem(CLAVE_REFRESH);
}

export class ApiError extends Error {
  constructor(status, datos) {
    super(mensajeDeError(status, datos));
    this.status = status;
    this.datos = datos;
  }
}

// Convierte la respuesta de error de DRF ({campo: [msgs]} o {detail}) en texto legible
function mensajeDeError(status, datos) {
  if (status === 429) return 'Demasiadas solicitudes: se alcanzó el límite (rate limit). Espere unos segundos.';
  if (status === 403 && (!datos || !datos.detail)) return 'No tiene permisos para esta acción.';
  if (!datos) return `Error ${status}`;
  if (typeof datos === 'string') return datos;
  if (datos.detail) return datos.detail;
  if (datos.message) return datos.message; // mensaje propio de API Gateway
  return Object.entries(datos)
    .map(([campo, msgs]) => {
      const texto = Array.isArray(msgs) ? msgs.join(' ') : typeof msgs === 'object' ? JSON.stringify(msgs) : msgs;
      return campo === 'non_field_errors' || campo === 'detalle_agenda' ? texto : `${campo}: ${texto}`;
    })
    .join(' · ');
}

async function leerCuerpo(respuesta) {
  const tipo = respuesta.headers.get('content-type') || '';
  if (respuesta.status === 204 || respuesta.status === 205) return null;
  if (tipo.includes('application/json')) return respuesta.json();
  return respuesta.text();
}

export async function login(username, password) {
  const r = await fetch(`${BASE}/api/auth/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const datos = await leerCuerpo(r);
  if (!r.ok) throw new ApiError(r.status, r.status === 401 ? { detail: 'Usuario o contraseña incorrectos.' } : datos);
  accessToken = datos.access;
  sessionStorage.setItem(CLAVE_REFRESH, datos.refresh);
}

async function refrescar() {
  const refresh = sessionStorage.getItem(CLAVE_REFRESH);
  if (!refresh) return false;
  const r = await fetch(`${BASE}/api/auth/token/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  });
  if (!r.ok) {
    sessionStorage.removeItem(CLAVE_REFRESH);
    return false;
  }
  const datos = await r.json();
  accessToken = datos.access;
  if (datos.refresh) sessionStorage.setItem(CLAVE_REFRESH, datos.refresh); // rotación de refresh
  return true;
}

export async function logout() {
  const refresh = sessionStorage.getItem(CLAVE_REFRESH);
  try {
    if (refresh && accessToken) await api('/api/auth/logout/', { method: 'POST', body: { refresh } });
  } catch {
    /* aunque falle, se limpia la sesión local */
  }
  accessToken = null;
  sessionStorage.removeItem(CLAVE_REFRESH);
}

// Llamada genérica. body puede ser objeto (se envía JSON) o FormData (multipart).
export async function api(ruta, { method = 'GET', body, reintento = true } = {}) {
  if (!accessToken && haySesionGuardada()) await refrescar();
  const headers = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  let cuerpo;
  if (body instanceof FormData) cuerpo = body;
  else if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    cuerpo = JSON.stringify(body);
  }
  const r = await fetch(`${BASE}${ruta}`, { method, headers, body: cuerpo });
  if (r.status === 401 && reintento && (await refrescar())) {
    return api(ruta, { method, body, reintento: false });
  }
  const datos = await leerCuerpo(r);
  if (r.status === 401) {
    accessToken = null;
    alExpirarSesion();
  }
  if (!r.ok) throw new ApiError(r.status, datos);
  return datos;
}
