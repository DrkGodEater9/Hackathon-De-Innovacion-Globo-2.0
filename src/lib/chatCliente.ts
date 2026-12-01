// Cliente del asistente con IA. Llama al backend de agentes (agente/ en local, Supabase en producción)
// y, si no está disponible, responde con el asistente por reglas (src/lib/asistente.ts) para que nunca quede sin respuesta.

import type { Interaccion } from '../data/types';
import { responder, type Respuesta } from './asistente';
import type { ContextoPagina, MensajeHistorial, PeticionChat, RespuestaChat } from './chatTipos';

/**
 * URL del backend:
 * - En desarrollo, "/api/chat": Vite lo redirige al servidor local (npm run agente).
 * - En producción, VITE_CHAT_URL (p. ej. https://<proyecto>.supabase.co/functions/v1/chat).
 *   Si no está definida, la página publicada usa directamente el asistente por reglas.
 */
const URL_CHAT: string | undefined = import.meta.env.VITE_CHAT_URL || (import.meta.env.DEV ? '/api/chat' : undefined);
/** Llave pública opcional (p. ej. la anon key de Supabase si la función exige JWT). Nunca una llave secreta. */
const LLAVE_PUBLICA: string | undefined = import.meta.env.VITE_CHAT_PUBLIC_KEY || undefined;
const TIEMPO_MAX_MS = 45_000;

let iaNoDisponibleHasta = 0;

export const iaConfigurada = () => !!URL_CHAT;

function respaldo(pregunta: string, ctx: { interacciones: Interaccion[]; conSesion: boolean }, motivo?: string): Respuesta {
  const r = responder(pregunta, ctx);
  return { ...r, origen: { tipo: 'reglas' }, aviso: motivo };
}

export async function preguntar(
  pregunta: string,
  historial: MensajeHistorial[],
  contexto: ContextoPagina,
  ctx: { interacciones: Interaccion[]; conSesion: boolean },
): Promise<Respuesta> {
  if (!URL_CHAT) return respaldo(pregunta, ctx);
  // Si el backend dijo hace poco que no hay IA, no se insiste en cada mensaje.
  if (Date.now() < iaNoDisponibleHasta) return respaldo(pregunta, ctx, 'Respondí con el asistente básico porque la IA no está disponible en este momento.');

  const cuerpo: PeticionChat = { pregunta, historial, contexto, sesion: ctx.conSesion };
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), TIEMPO_MAX_MS);
  try {
    const r = await fetch(URL_CHAT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(LLAVE_PUBLICA ? { Authorization: `Bearer ${LLAVE_PUBLICA}`, apikey: LLAVE_PUBLICA } : {}) },
      body: JSON.stringify(cuerpo),
      signal: ctrl.signal,
    });
    if (r.status === 429) {
      const e = (await r.json().catch(() => ({}))) as { mensaje?: string };
      return { texto: [e.mensaje ?? 'Hiciste muchas preguntas seguidas. Espera unos minutos.'], origen: { tipo: 'guardian' } };
    }
    if (!r.ok) {
      if (r.status === 503 || r.status === 404) iaNoDisponibleHasta = Date.now() + 60_000;
      return respaldo(pregunta, ctx, 'Respondí con el asistente básico porque la IA no está disponible en este momento.');
    }
    const d = (await r.json()) as RespuestaChat;
    return { texto: d.texto, tarjetas: d.tarjetas, enlaces: d.enlaces, sugerencias: d.sugerencias, fuente: d.fuente, origen: d.origen, aviso: d.aviso };
  } catch {
    iaNoDisponibleHasta = Date.now() + 30_000;
    return respaldo(pregunta, ctx, 'Respondí con el asistente básico porque no pude conectarme con la IA.');
  } finally {
    clearTimeout(reloj);
  }
}
