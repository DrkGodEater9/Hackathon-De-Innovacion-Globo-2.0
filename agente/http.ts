// Manejador HTTP con la API estándar Request/Response: sirve igual en Node (servidor-dev.ts) y en otros entornos con la API estándar.
//   POST /chat   (o /api/chat)  → respuesta del asistente
//   GET  /salud  (o /api/salud) → proveedores configurados (sin llaves)

import { atenderChat, normalizarPeticion, type DepsChat } from './chat.ts';
import { SinModeloError } from './llm.ts';

export interface OpcionesHttp {
  /** Orígenes permitidos (CORS). Vacío o "*" = cualquiera. */
  origenes: string[];
  limitePublico: number;
  limiteSesion: number;
}

export function crearLimitador(ventanaMs = 10 * 60_000) {
  const registro = new Map<string, number[]>();
  return (clave: string, max: number) => {
    const ahora = Date.now();
    const recientes = (registro.get(clave) ?? []).filter((t) => ahora - t < ventanaMs);
    if (recientes.length >= max) {
      registro.set(clave, recientes);
      return false;
    }
    recientes.push(ahora);
    registro.set(clave, recientes);
    if (registro.size > 10_000) registro.clear();
    return true;
  };
}

export function crearManejador(deps: DepsChat, opciones: OpcionesHttp) {
  const permitir = crearLimitador();

  const cors = (origen: string | null): Record<string, string> => {
    const todos = !opciones.origenes.length || opciones.origenes.includes('*');
    const valido = todos ? '*' : origen && opciones.origenes.includes(origen) ? origen : opciones.origenes[0];
    return {
      'Access-Control-Allow-Origin': valido,
      'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, x-client-info',
      Vary: 'Origin',
    };
  };
  const json = (cuerpo: unknown, estado: number, h: Record<string, string>) =>
    new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...h, 'Content-Type': 'application/json; charset=utf-8' } });

  return async function manejar(req: Request, ip: string): Promise<Response> {
    const h = cors(req.headers.get('origin'));
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    const ruta = new URL(req.url).pathname.replace(/\/+$/, '');

    if (req.method === 'GET' && /(^|\/)salud$/.test(ruta)) {
      return json({ ok: true, repositorio: deps.repo.nombre, ia: deps.llm.disponible, proveedores: deps.llm.proveedores, fecha_referencia: deps.config.hoy() }, 200, h);
    }
    if (req.method !== 'POST' || !/(^|\/)chat$/.test(ruta)) return json({ error: 'no_encontrado' }, 404, h);

    const texto = await req.text();
    if (texto.length > 64_000) return json({ error: 'muy_grande' }, 413, h);
    let cuerpo: unknown;
    try {
      cuerpo = JSON.parse(texto);
    } catch {
      return json({ error: 'json_invalido' }, 400, h);
    }
    const peticion = normalizarPeticion(cuerpo);
    if (!permitir(ip, peticion.sesion ? opciones.limiteSesion : opciones.limitePublico)) {
      return json({ error: 'limite', mensaje: 'Hiciste muchas preguntas seguidas. Espera unos minutos e inténtalo de nuevo.' }, 429, h);
    }
    try {
      return json(await atenderChat(peticion, deps), 200, h);
    } catch (e) {
      if (e instanceof SinModeloError) return json({ error: 'sin_modelo', mensaje: 'El asistente con IA no está disponible en este momento.', detalle: e.message }, 503, h);
      console.error('[chat] error', e);
      return json({ error: 'interno' }, 500, h);
    }
  };
}
