// Configuración en tiempo de ejecución del frontend (se edita en la EC2 sin recompilar).
// API_URL: URL de la etapa de API Gateway, ej: https://abc123.execute-api.us-east-1.amazonaws.com/prod
// BACKEND_URL: dirección directa de la EC2 backend (solo para los botones Django Admin y API Docs)
window.PETCARE_CONFIG = {
  API_URL: 'http://127.0.0.1:8000',
  BACKEND_URL: 'http://127.0.0.1:8000'
};
