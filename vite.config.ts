import react from '@vitejs/plugin-react';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';
import { generarInteracciones } from './src/data/seed';
import { crearApi, peticionDesdeUrl } from './src/lib/apiPublica';

/**
 * Sirve la API pública de solo lectura (/api/v1) en desarrollo y en `vite preview`, con la misma lógica que la función de Vercel
 * (api/v1/[...ruta].ts). Va antes que el proxy del asistente (/api → servidor del agente), que solo atiende el resto de /api.
 */
function apiPublica(): Plugin {
  let datos: ReturnType<typeof generarInteracciones> | null = null;
  const api = crearApi({ contexto: () => ({ interacciones: (datos ??= generarInteracciones()) }) });
  const montar = (middlewares: { use: (ruta: string, fn: (req: IncomingMessage & { originalUrl?: string }, res: ServerResponse) => void) => unknown }): void => {
    middlewares.use('/api/v1', (req, res) => {
      const r = api(peticionDesdeUrl(req.method ?? 'GET', req.originalUrl ?? req.url ?? '/api/v1', req.socket.remoteAddress ?? 'local', req.headers));
      res.statusCode = r.estado;
      for (const [k, v] of Object.entries(r.cabeceras)) res.setHeader(k, v);
      res.end(r.cuerpo);
    });
  };
  // Los ganchos no deben devolver nada: Vite trataría una función devuelta como un gancho posterior.
  return { name: 'globo-api-publica', configureServer(s) { montar(s.middlewares); }, configurePreviewServer(s) { montar(s.middlewares); } };
}

// base relativa para poder publicar en GitHub Pages o cualquier subcarpeta
export default defineConfig({
  plugins: [react(), apiPublica()],
  base: './',
  // En desarrollo, el resto de /api va al servidor local del asistente (npm run agente).
  server: { proxy: { '/api': 'http://localhost:8787' } },
});
