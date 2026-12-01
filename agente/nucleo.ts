// Núcleo del backend de Google Apps Script: recibe una solicitud ya leída y devuelve un objeto JSON. Es lógica pura
// (sin ContentService ni SpreadsheetApp), así se prueba completo en Node. Lo conecta agente/entradas/apps-script.ts.
//
//   POST {accion:'chat', ...}                         → atenderChat
//   POST {accion:'interes', tipo, id, perfil?, ...}   → «Me interesa para Bogotá» (un voto por hallazgo y día)
//   GET  ?accion=hallazgos  (o POST)                  → hallazgos públicos con conteos de interés
//   POST {accion:'admin', token, op, ...}             → vigia | cargar_ofertas | reclasificar | semillas | estado
//   GET  sin accion                                   → estado del servicio
//
// Apps Script no puede responder con códigos HTTP (ContentService siempre devuelve 200): el código va en `estado`.

import type { Config, LeerEnv } from './config.ts';
import { atenderChat, normalizarPeticion } from './chat.ts';
import { revisar } from './guardian.ts';
import { SinModeloError, type ClienteLLM } from './llm.ts';
import type { Repositorio } from './repositorio/tipos.ts';
import { PERFILES_INTERES, revisarComentario, type PerfilInteres } from '../src/lib/interesReglas.ts';
import type { OfertaRaw } from '../src/lib/oferta.ts';

export type Salida = { ok: boolean; estado: number; [clave: string]: unknown };

export interface OperacionesAdmin {
  vigia(): Promise<unknown>;
  cargarOfertas(items: OfertaRaw[]): Promise<unknown>;
  reclasificar(): Promise<unknown>;
  semillas(): Promise<unknown>;
  estado(): Promise<unknown>;
}

export interface DepsNucleo {
  repo: Repositorio;
  llm: ClienteLLM;
  config: Config;
  env: LeerEnv;
  /** Límite blando por ventana (ver agente/limite.ts). */
  limitar: (clave: string, max: number, ventanaSeg: number) => boolean;
  /** SHA-256 en hexadecimal (en Apps Script: Utilities.computeDigest). */
  sha256: (texto: string) => string;
  /** Sección crítica de escritura (en Apps Script: LockService). El código dentro NO debe usar await antes de escribir. */
  bloqueo: <T>(f: () => T) => T;
  admin: OperacionesAdmin;
  /** Día de hoy en Bogotá (AAAA-MM-DD). */
  hoyBogota: () => string;
}

export interface Solicitud {
  metodo: 'GET' | 'POST';
  /** Cuerpo de texto de un POST (JSON). */
  cuerpo?: string;
  parametros?: Record<string, string>;
}

const TAM_MAX = 64_000;
const MOTIVOS_RECHAZADOS_EN_COMENTARIOS = ['inyeccion', 'datos_personales', 'opinion_politica', 'ofensivo'];

const error = (estado: number, codigo: string, mensaje?: string, extra: Record<string, unknown> = {}): Salida => ({ ok: false, estado, error: codigo, ...(mensaje ? { mensaje } : {}), ...extra });

/** El identificador anónimo lo genera el navegador (localStorage). No es un dato personal. */
const idAnonimo = (v: unknown) => (typeof v === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(v) ? v : null);

/** Comparación sin salida temprana, para no filtrar el token por tiempos. */
function iguales(a: string, b: string) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export async function atenderSolicitud(s: Solicitud, deps: DepsNucleo): Promise<Salida> {
  let cuerpo: Record<string, unknown> = {};
  if (s.metodo === 'POST') {
    const texto = s.cuerpo ?? '';
    if (texto.length > TAM_MAX) return error(413, 'muy_grande');
    try {
      const j = JSON.parse(texto || '{}');
      if (j && typeof j === 'object' && !Array.isArray(j)) cuerpo = j as Record<string, unknown>;
      else return error(400, 'json_invalido');
    } catch {
      return error(400, 'json_invalido');
    }
  }
  const accion = String(cuerpo.accion ?? s.parametros?.accion ?? '');

  try {
    if (!accion && s.metodo === 'GET') return estadoServicio(deps);
    switch (accion) {
      case 'chat': return await chat(cuerpo, deps);
      case 'interes': return await interes(cuerpo, deps);
      case 'hallazgos': return await hallazgos(deps);
      case 'admin': return await admin(cuerpo, deps);
      default: return error(400, 'accion_desconocida', 'Usa POST con {"accion": "chat" | "interes" | "hallazgos" | "admin"}.');
    }
  } catch (e) {
    // Nunca se devuelve el detalle del error al navegador (puede incluir rutas o datos): solo queda en el registro de Apps Script.
    console.error('[nucleo] error', accion, (e as Error)?.message);
    return error(500, 'interno');
  }
}

function estadoServicio(d: DepsNucleo): Salida {
  return { ok: true, estado: 200, servicio: 'GLOBO', repositorio: d.repo.nombre, ia: d.llm.disponible, proveedores: d.llm.proveedores, fecha: d.hoyBogota() };
}

async function chat(b: Record<string, unknown>, d: DepsNucleo): Promise<Salida> {
  const peticion = normalizarPeticion(b);
  const anonimo = idAnonimo(b.anonimo) ?? 'sin-id';
  if (!d.limitar(`chat:${anonimo}`, peticion.sesion ? d.config.limiteSesion : d.config.limitePublico, 600)) {
    return error(429, 'limite', 'Hiciste muchas preguntas seguidas. Espera unos minutos e inténtalo de nuevo.');
  }
  if (!d.limitar('chat:global', Number(d.env('LIMITE_GLOBAL_HORA') ?? 300), 3600)) {
    return error(429, 'limite', 'El asistente está recibiendo muchas consultas en este momento. Inténtalo de nuevo en unos minutos.');
  }
  try {
    const r = await atenderChat(peticion, { repo: d.repo, llm: d.llm, config: d.config });
    return { ...r, ok: true, estado: 200 };
  } catch (e) {
    if (e instanceof SinModeloError) return error(503, 'sin_modelo', 'El asistente con IA no está disponible en este momento.');
    throw e;
  }
}

async function interes(b: Record<string, unknown>, d: DepsNucleo): Promise<Salida> {
  const sal = d.env('INTERES_SAL');
  if (!sal) return error(503, 'sin_configurar', 'Falta la propiedad INTERES_SAL del script.');
  const anonimo = idAnonimo(b.anonimo);
  const tipo = b.tipo;
  const id = b.id;
  if (!anonimo || (tipo !== 'noticia' && tipo !== 'oferta') || typeof id !== 'string' || !/^[A-Za-z0-9-]{3,40}$/.test(id)) return error(400, 'datos_invalidos');
  if (!d.limitar(`interes:${anonimo}`, 30, 3600) || !d.limitar('interes:global', 600, 3600)) return error(429, 'limite', 'Demasiadas solicitudes. Inténtalo más tarde.');

  const perfil = typeof b.perfil === 'string' && b.perfil in PERFILES_INTERES ? (b.perfil as PerfilInteres) : undefined;
  const comentario = typeof b.comentario === 'string' ? b.comentario.trim() : '';
  // Revisión del comentario: datos personales e insultos (reglas propias) y, además, el guardián del asistente.
  const problema = revisarComentario(comentario);
  if (problema) return error(422, 'comentario_rechazado', problema);
  const veredicto = comentario ? revisar(comentario, false).bloqueo : undefined;
  if (veredicto && MOTIVOS_RECHAZADOS_EN_COMENTARIOS.includes(veredicto)) {
    return error(422, 'comentario_rechazado', 'Reformula el comentario: no admitimos datos personales, instrucciones al sistema, opiniones políticas ni insultos.');
  }

  // Huella: hash(identificador anónimo + día + sal secreta). Cambia cada día y no permite recuperar el identificador.
  const huella = d.sha256(`${sal}|${d.hoyBogota()}|${anonimo}`);
  // El chequeo de «ya votó» y la escritura van juntos dentro del bloqueo (sin await antes de escribir).
  const nuevo = await d.bloqueo(() => d.repo.registrarInteres!({ clave: id, tipo, perfil, comentario: comentario || undefined, huella }));
  return nuevo ? { ok: true, estado: 201 } : { ok: true, estado: 200, registrado: false, motivo: 'ya_registrado_hoy' };
}

/** Lo que lee el frontend público: sin puntaje, justificación ni evidencia (eso es de la bandeja interna) y sin comentarios. */
async function hallazgos(d: DepsNucleo): Promise<Salida> {
  const hoy = d.config.hoy();
  const [hs, ints] = await Promise.all([d.repo.hallazgos(hoy), d.repo.intereses()]);
  const lista = hs
    .filter((h) => !h.cierre || h.cierre >= hoy)
    .slice(0, 500)
    .map((h) => ({
      id: h.id, titulo: h.titulo, tipo: h.tipo, subtipo: h.subtipo, organizacion: h.organizacion, esAliado: h.esAliado, programas: h.pdd.programas, metas: h.pdd.metas,
      cierre: h.cierre, fuente: h.fuente.nombre, url: h.url, origen: h.origen, intereses: ints.get(h.id)?.total ?? 0,
    }));
  return { ok: true, estado: 200, fecha: hoy, total: lista.length, hallazgos: lista };
}

async function admin(b: Record<string, unknown>, d: DepsNucleo): Promise<Salida> {
  const token = d.env('CRON_TOKEN');
  if (!token) return error(503, 'sin_configurar', 'Falta la propiedad CRON_TOKEN del script.');
  if (!d.limitar('admin', 30, 600)) return error(429, 'limite');
  if (!iguales(String(b.token ?? ''), token)) return error(401, 'no_autorizado');
  switch (b.op) {
    case 'vigia': return { ok: true, estado: 200, resultado: await d.admin.vigia() };
    case 'cargar_ofertas': {
      const items = (Array.isArray(b.items) ? b.items : []).filter((o): o is OfertaRaw => !!o && typeof o.n === 'string' && typeof o.u === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(String(o.f)));
      if (!items.length) return error(400, 'sin_ofertas', 'Cada oferta necesita n (nombre), d (descripción), t (tipo), f (cierre AAAA-MM-DD) y u (enlace).');
      return { ok: true, estado: 200, resultado: await d.admin.cargarOfertas(items) };
    }
    case 'reclasificar': return { ok: true, estado: 200, resultado: await d.admin.reclasificar() };
    case 'semillas': return { ok: true, estado: 200, resultado: await d.admin.semillas() };
    case 'estado': return { ok: true, estado: 200, resultado: await d.admin.estado() };
    default: return error(400, 'op_desconocida', 'op: vigia | cargar_ofertas | reclasificar | semillas | estado');
  }
}
