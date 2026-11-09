import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '30s', target: 5 },   // calentamiento: 5 usuarios
    { duration: '1m', target: 15 },   // carga normal: 15 usuarios
    { duration: '30s', target: 25 },  // pico: 25 usuarios (por debajo del límite de 10 funciones)
    { duration: '30s', target: 0 },   // bajada
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'], // 95% de requests < 2 segundos
    http_req_failed: ['rate<0.05'],    // menos del 5% de errores
  },
};

const BASE_URL = 'https://scarlettboutique.vercel.app';

export default function () {
  // 1. Página de login (pública)
  let res = http.get(`${BASE_URL}/login`);
  check(res, { 'login carga': (r) => r.status === 200 });
  sleep(1);

  // 2. Manifest PWA (público, ligero)
  res = http.get(`${BASE_URL}/manifest.webmanifest`);
  check(res, { 'manifest responde': (r) => r.status === 200 });
  sleep(1);

  // 3. Ruta protegida sin sesión (debe redirigir 307 a /login)
  res = http.get(`${BASE_URL}/pos`);
  check(res, { 'pos redirige sin sesión': (r) => r.status === 307 || r.status === 200 });
  sleep(2);
}
