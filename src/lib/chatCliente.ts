// Cliente del asistente con IA. Llama al backend de agentes (agente/ en local, Google Apps Script en producción)
// y, si no está disponible, responde con el asistente por reglas (src/lib/asistente.ts) para que nunca quede sin respuesta.

import type { Interaccion } from '../data/types';
import { responder, type Respuesta } from './asistente';
import { apiConfigurada, llamarApi } from './apiCliente';
import type { ContextoPagina, MensajeHistorial, PeticionChat, RespuestaChat } from './chatTipos';

const TIEMPO_MAX_MS = 45_000;

let iaNoDisponibleHasta = 0;

export const iaConfigurada = apiConfigurada;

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
  if (!apiConfigurada()) return respaldo(pregunta, ctx);
  // Si el backend dijo hace poco que no hay IA, no se insiste en cada mensaje.
  if (Date.now() < iaNoDisponibleHasta) return respaldo(pregunta, ctx, 'Respondí con el asistente básico porque la IA no está disponible en este momento.');

  const cuerpo: PeticionChat = { pregunta, historial, contexto, sesion: ctx.conSesion };
  try {
    const { estado, datos } = await llamarApi({ accion: 'chat', ...cuerpo }, TIEMPO_MAX_MS);
    if (estado === 429) {
      return { texto: [typeof datos.mensaje === 'string' ? datos.mensaje : 'Hiciste muchas preguntas seguidas. Espera unos minutos.'], origen: { tipo: 'guardian' } };
    }
    if (estado !== 200) {
      // 503 = sin IA o sin configurar el backend; 404 = la URL no es la del backend
      if (estado === 503 || estado === 404) iaNoDisponibleHasta = Date.now() + 60_000;
      return respaldo(pregunta, ctx, 'Respondí con el asistente básico porque la IA no está disponible en este momento.');
    }
    const d = datos as unknown as RespuestaChat;
    return { texto: d.texto, tarjetas: d.tarjetas, enlaces: d.enlaces, sugerencias: d.sugerencias, fuente: d.fuente, origen: d.origen, aviso: d.aviso };
  } catch {
    iaNoDisponibleHasta = Date.now() + 30_000;
    return respaldo(pregunta, ctx, 'Respondí con el asistente básico porque no pude conectarme con la IA.');
  }
}
