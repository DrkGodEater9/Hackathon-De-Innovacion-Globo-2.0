// Función de Vercel que sirve la API pública de solo lectura en /api/v1/... Toda la lógica está en src/lib/apiPublica.ts (la misma que usa el
// servidor de desarrollo y las pruebas). Aquí solo se traduce la petición y la respuesta de Vercel.
//
// Datos: en este prototipo sirve el conjunto sintético de referencia (src/data/seed.ts). En producción, reemplazar `interacciones()` por la
// lectura de la base real. El límite de uso es por instancia de la función (en memoria): para un límite global usar el de la plataforma.

import { generarInteracciones } from '../../src/data/seed';
import { crearApi, peticionDesdeUrl } from '../../src/lib/apiPublica';
import type { Interaccion } from '../../src/data/types';

interface Peticion { method?: string; url?: string; headers: Record<string, string | string[] | undefined>; socket?: { remoteAddress?: string } }
interface Respuesta { statusCode: number; setHeader(k: string, v: string): void; end(cuerpo?: string): void }

let datos: Interaccion[] | null = null;
const interacciones = () => (datos ??= generarInteracciones());
const api = crearApi({ contexto: () => ({ interacciones: interacciones() }) });

export default function handler(req: Peticion, res: Respuesta) {
  const reenviada = req.headers['x-forwarded-for'];
  const ip = (Array.isArray(reenviada) ? reenviada[0] : reenviada)?.split(',')[0].trim() || req.socket?.remoteAddress || 'desconocida';
  const r = api(peticionDesdeUrl(req.method ?? 'GET', req.url ?? '/api/v1', ip, req.headers));
  res.statusCode = r.estado;
  for (const [k, v] of Object.entries(r.cabeceras)) res.setHeader(k, v);
  res.end(r.cuerpo);
}
