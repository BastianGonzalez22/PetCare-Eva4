// Copia index.html y config.js de public/ a dist/ (config.js se edita en el servidor, sin recompilar)
import { cpSync, mkdirSync } from 'node:fs';
mkdirSync('dist/assets', { recursive: true });
cpSync('public', 'dist', { recursive: true });
console.log('public/ copiado a dist/');
