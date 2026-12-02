// Núcleo del backend de Google Apps Script: recibe una solicitud ya leída y devuelve un objeto JSON. Es lógica pura
// (sin ContentService ni SpreadsheetApp), así se prueba completo en Node. Lo conecta agente/entradas/apps-script.ts.
//
//   POST {accion:'login', tipoDocumento, documento, clave} → token de sesión firmado (HMAC) y datos del usuario
//   POST {accion:'interacciones_cambios', token?}      → lo que las personas crearon o modificaron (sin nombres si no hay token)
//   POST {accion:'interaccion_guardar', token, interaccion, nueva, enviar}   → crear/editar (permisos según el token)
//   POST {accion:'interaccion_transicion', token, id, paso, comentario?}   → enviar | devolver | validar | aprobar
//   POST {accion:'chat', token?, ...}                 → atenderChat (las herramientas internas exigen un token válido)
//   POST {accion:'interes', tipo, id, perfil?, ...}   → «Me interesa para Bogotá» (un voto por hallazgo y día)
//   GET  ?accion=hallazgos  (o POST)                  → hallazgos públicos con conteos de interés
//   POST {accion:'admin', token, op, ...}             → vigia | cargar_ofertas | reclasificar | semillas | estado | crear_usuario
//   GET  sin accion                                   → estado del servicio
//
// Apps Script no puede responder con códigos HTTP (ContentService siempre devuelve 200): el código va en `estado`.

import type { Config, LeerEnv } from './config.ts';
import { atenderChat, normalizarPeticion } from './chat.ts';
import { revisar } from './guardian.ts';
import { SinModeloError, type ClienteLLM } from './llm.ts';
import type { Repositorio } from './repositorio/tipos.ts';
import { guardarInteraccion, sinNombres, transicionar, type Resultado } from './interacciones-escritura.ts';
import { CLAVE_MIN, firmarToken, hashClave, iguales, llaveDocumento, ROLES_SESION, TIPOS_DOCUMENTO, tokenVencido, verificarToken, type Reclamaciones, type RolSesion } from './sesion.ts';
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
  /** HMAC-SHA256 en hexadecimal (en Apps Script: Utilities.computeHmacSha256Signature). */
  hmac: (mensaje: string, secreto: string) => string;
  /** Texto aleatorio para sales (en Apps Script: Utilities.getUuid). */
  aleatorio: () => string;
  /** Reloj en milisegundos (inyectable para probar el vencimiento). */
  ahora: () => number;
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
      case 'login': return await login(cuerpo, deps);
      case 'interacciones_cambios': return await interaccionesCambios(cuerpo, deps);
      case 'interaccion_guardar': return await interaccionGuardar(cuerpo, deps);
      case 'interaccion_transicion': return await interaccionTransicion(cuerpo, deps);
      case 'chat': return await chat(cuerpo, deps);
      case 'interes': return await interes(cuerpo, deps);
      case 'hallazgos': return await hallazgos(deps);
      case 'noticias': return await noticias(deps);
      case 'admin': return await admin(cuerpo, deps);
      default: return error(400, 'accion_desconocida', 'Usa POST con {"accion": "login" | "chat" | "interes" | "hallazgos" | "noticias" | "interacciones_cambios" | "interaccion_guardar" | "interaccion_transicion" | "admin"}.');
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
  // La sesión la decide el servidor: el campo `sesion` que manda el navegador se ignora; solo cuenta un token firmado y vigente.
  const s = sesionDe(b, d);
  if (!s.ok) return s.salida;
  const reclamaciones = s.claims;
  const peticion = { ...normalizarPeticion(b), sesion: !!reclamaciones };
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

/**
 * Sesión de una petición: sin token es una persona anónima (claims null); con un token válido, sus reclamaciones; con uno
 * vencido o alterado, un error 401 que el navegador usa para pedir iniciar sesión de nuevo.
 */
function sesionDe(b: Record<string, unknown>, d: DepsNucleo): { ok: true; claims: Reclamaciones | null } | { ok: false; salida: Salida } {
  if (b.token == null) return { ok: true, claims: null };
  const secreto = d.env('SESION_SECRETO') ?? '';
  const ahora = d.ahora();
  if (tokenVencido(b.token, secreto, d.hmac, ahora)) return { ok: false, salida: error(401, 'sesion_expirada', 'Tu sesión venció. Vuelve a iniciar sesión.') };
  const claims = verificarToken(b.token, secreto, d.hmac, ahora);
  return claims ? { ok: true, claims } : { ok: false, salida: error(401, 'token_invalido') };
}

const HORAS_SESION_DEFECTO = 8;
const DOCUMENTO_VALIDO = /^[A-Za-z0-9]{4,20}$/;

/** Inicio de sesión. Siempre responde lo mismo si falla (cuenta inexistente, inactiva o clave mala): no revela qué cuentas existen. */
async function login(b: Record<string, unknown>, d: DepsNucleo): Promise<Salida> {
  const secreto = d.env('SESION_SECRETO');
  if (!secreto) return error(503, 'sin_configurar', 'Falta la propiedad SESION_SECRETO del script.');
  const anonimo = idAnonimo(b.anonimo) ?? 'sin-id';
  if (!d.limitar(`login:${anonimo}`, 10, 600) || !d.limitar('login:global', 200, 3600)) {
    return error(429, 'limite', 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.');
  }
  const tipo = b.tipoDocumento;
  const documento = b.documento;
  const clave = b.clave;
  if (typeof tipo !== 'string' || !(TIPOS_DOCUMENTO as readonly string[]).includes(tipo) || typeof documento !== 'string' || !DOCUMENTO_VALIDO.test(documento.trim()) || typeof clave !== 'string' || !clave || clave.length > 200) {
    return error(400, 'datos_invalidos');
  }
  const llave = llaveDocumento(d.sha256, secreto, tipo, documento);
  // Además del límite por navegador, un límite por cuenta frena a quien rote de navegador para adivinar una clave.
  if (!d.limitar(`login-cuenta:${llave}`, 5, 600)) return error(429, 'limite', 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.');

  const u = (await d.repo.usuarioPorLlave?.(llave)) ?? null;
  // Se calcula el hash también si la cuenta no existe, para que el tiempo de respuesta no delate si existe.
  const hash = hashClave(d.sha256, u?.sal ?? 'sal-ficticia', clave);
  if (!u || !u.activo || !iguales(hash, u.claveHash)) return error(401, 'credenciales_invalidas', 'Los datos no coinciden con ninguna cuenta activa.');

  const horas = Math.min(Math.max(Number(d.env('SESION_HORAS')) || HORAS_SESION_DEFECTO, 1), 72);
  const exp = d.ahora() + horas * 3_600_000;
  const token = firmarToken({ sub: u.id, rol: u.rol, ent: u.entidadId, nom: u.nombre, exp }, secreto, d.hmac);
  return { ok: true, estado: 200, token, exp, usuario: { id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol, entidadId: u.entidadId, activo: true } };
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

/**
 * Noticias reales del radar para la página Actualidad: las del radar automático y las del Vigía de los últimos 30 días.
 * Las simuladas del prototipo no se devuelven (la página las usa solo si no hay reales) ni las que la Consejería descartó.
 */
async function noticias(d: DepsNucleo): Promise<Salida> {
  const hoy = d.config.hoy();
  const desde = new Date(Date.parse(hoy) - 30 * 864e5).toISOString().slice(0, 10);
  const lista = (await d.repo.noticias())
    .filter((n) => !n.simulada && n.fecha >= desde)
    .slice(0, 300);
  return { ok: true, estado: 200, fecha: hoy, total: lista.length, noticias: lista };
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
    case 'crear_usuario': return await crearUsuario(b, d);
    default: return error(400, 'op_desconocida', 'op: vigia | cargar_ofertas | reclasificar | semillas | estado | crear_usuario');
  }
}

/** Crea o actualiza una cuenta (solo con CRON_TOKEN). Es la única forma de dar de alta usuarios: la clave nunca se guarda en claro. */
async function crearUsuario(b: Record<string, unknown>, d: DepsNucleo): Promise<Salida> {
  const secreto = d.env('SESION_SECRETO');
  if (!secreto) return error(503, 'sin_configurar', 'Falta la propiedad SESION_SECRETO del script.');
  if (!d.repo.guardarUsuario) return error(501, 'no_soportado');
  const texto = (v: unknown, max: number) => (typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : null);
  const id = texto(b.id, 40);
  const nombre = texto(b.nombre, 120);
  const entidadId = texto(b.entidadId, 20);
  const tipo = b.tipoDocumento;
  const documento = texto(b.documento, 20);
  const clave = typeof b.clave === 'string' ? b.clave : '';
  const rol = b.rol as RolSesion;
  if (!id || !/^[A-Za-z0-9-]+$/.test(id) || !nombre || !entidadId || !documento || !DOCUMENTO_VALIDO.test(documento) || typeof tipo !== 'string' || !(TIPOS_DOCUMENTO as readonly string[]).includes(tipo) || !ROLES_SESION.includes(rol)) {
    return error(400, 'datos_invalidos', 'Se necesitan id, nombre, rol (ADMIN | ENLACE_ENTIDAD), entidadId, tipoDocumento, documento y clave.');
  }
  if (clave.length < CLAVE_MIN) return error(400, 'clave_debil', `La clave debe tener al menos ${CLAVE_MIN} caracteres.`);
  const sal = d.aleatorio() + d.aleatorio();
  const registro = {
    id, nombre, rol, entidadId, correo: typeof b.correo === 'string' ? b.correo.slice(0, 120) : '', activo: b.activo !== false,
    llaveDocumento: llaveDocumento(d.sha256, secreto, tipo, documento), sal, claveHash: hashClave(d.sha256, sal, clave),
  };
  await d.bloqueo(() => d.repo.guardarUsuario!(registro));
  return { ok: true, estado: 201, usuario: { id, rol, entidadId, activo: registro.activo } };
}

// ---------- Interacciones ----------

const ID_INTERACCION = /^\d{4}-\d{4,}$/;

/** Lo que cambiaron las personas desde la carga inicial. Público; los nombres solo se ven con un token válido. */
async function interaccionesCambios(b: Record<string, unknown>, d: DepsNucleo): Promise<Salida> {
  if (!d.repo.interaccionesDeUsuarios) return error(501, 'no_soportado');
  const s = sesionDe(b, d);
  if (!s.ok) return s.salida;
  const lista = await d.repo.interaccionesDeUsuarios();
  return { ok: true, estado: 200, interacciones: s.claims ? lista : lista.map(sinNombres) };
}

/** Pide un token válido para escribir; devuelve las reclamaciones o la salida de error. */
function exigirSesion(b: Record<string, unknown>, d: DepsNucleo): { claims: Reclamaciones } | { salida: Salida } {
  const s = sesionDe(b, d);
  if (!s.ok) return { salida: s.salida };
  if (!s.claims) return { salida: error(401, 'no_autorizado', 'Inicia sesión para hacer esto.') };
  if (!d.limitar(`escritura:${s.claims.sub}`, 120, 600)) return { salida: error(429, 'limite', 'Hiciste muchos cambios seguidos. Espera unos minutos.') };
  return { claims: s.claims };
}

const deResultado = (r: Resultado): Salida => (r.ok ? { ok: true, estado: 200, interaccion: r.interaccion } : error(r.estado, r.error, r.mensaje));

async function interaccionGuardar(b: Record<string, unknown>, d: DepsNucleo): Promise<Salida> {
  const { guardarInteraccion: guardar, interaccionPorId, siguienteIdInteraccion } = d.repo;
  if (!guardar || !interaccionPorId || !siguienteIdInteraccion) return error(501, 'no_soportado');
  const e = exigirSesion(b, d);
  if ('salida' in e) return e.salida;
  const nueva = b.nueva === true;
  const entrante = b.interaccion as { id?: unknown; fechaRegistro?: unknown } | null;
  const id = entrante && typeof entrante.id === 'string' ? entrante.id : '';
  if (!nueva && !ID_INTERACCION.test(id)) return error(400, 'datos_invalidos', 'Falta el id de la interacción.');
  const anio = nueva && typeof entrante?.fechaRegistro === 'string' && /^\d{4}-/.test(entrante.fechaRegistro) ? entrante.fechaRegistro.slice(0, 4) : d.hoyBogota().slice(0, 4);

  // Leer, decidir y escribir van juntos dentro del bloqueo: dos personas guardando a la vez no se pisan ni repiten el id.
  return await d.bloqueo(async () => {
    const existente = nueva ? null : await interaccionPorId(id);
    const idNuevo = nueva ? await siguienteIdInteraccion(anio) : '';
    const r = guardarInteraccion({ entrante: b.interaccion, nueva, enviar: b.enviar === true, existente, idNuevo, claims: e.claims, ahora: d.ahora() });
    if (r.ok) await guardar(r.interaccion);
    return deResultado(r);
  });
}

async function interaccionTransicion(b: Record<string, unknown>, d: DepsNucleo): Promise<Salida> {
  const { guardarInteraccion: guardar, interaccionPorId } = d.repo;
  if (!guardar || !interaccionPorId) return error(501, 'no_soportado');
  const e = exigirSesion(b, d);
  if ('salida' in e) return e.salida;
  const id = typeof b.id === 'string' ? b.id : '';
  if (!ID_INTERACCION.test(id)) return error(400, 'datos_invalidos', 'Falta el id de la interacción.');
  return await d.bloqueo(async () => {
    const r = transicionar({ existente: await interaccionPorId(id), accion: b.paso, comentario: b.comentario, claims: e.claims, ahora: d.ahora() });
    if (r.ok) await guardar(r.interaccion);
    return deResultado(r);
  });
}
