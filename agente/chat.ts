// Punto de entrada del asistente: guardián → enrutador → agentes en paralelo → ensamblador.
// No depende de Node ni de Apps Script: lo usan el servidor local (servidor-dev.ts) y la aplicación web de Apps Script.

import type { Interaccion } from '../src/data/types.ts';
import type { ContextoPagina, MensajeHistorial, PeticionChat, RespuestaChat } from '../src/lib/chatTipos.ts';
import { AGENTES } from './agentes/definiciones.ts';
import { ejecutarAgente, type SalidaAgente } from './agentes/ejecutar.ts';
import type { Config } from './config.ts';
import { dominiosDe, limpiarTexto, unirEnlaces, unirTarjetas } from './ensamblador.ts';
import { enrutar } from './enrutador.ts';
import { revisar, SUGERENCIAS_GENERALES } from './guardian.ts';
import { SinModeloError, type ClienteLLM } from './llm.ts';
import type { Repositorio } from './repositorio/tipos.ts';

export interface DepsChat {
  repo: Repositorio;
  llm: ClienteLLM;
  config: Config;
}

const TIPOS_ENTIDAD = ['interaccion', 'pais', 'noticia', 'oportunidad', 'indice'];

/** Valida y recorta lo que llega del navegador (nunca se confía en su forma). */
export function normalizarPeticion(cuerpo: unknown): PeticionChat {
  const b = (cuerpo && typeof cuerpo === 'object' ? cuerpo : {}) as Record<string, unknown>;
  const historial: MensajeHistorial[] = (Array.isArray(b.historial) ? b.historial : [])
    .filter((m): m is MensajeHistorial => !!m && typeof m === 'object' && (m.rol === 'usuario' || m.rol === 'asistente') && typeof m.texto === 'string')
    .slice(-8)
    .map((m) => ({ rol: m.rol, texto: m.texto.slice(0, 800) }));
  const c = (b.contexto && typeof b.contexto === 'object' ? b.contexto : {}) as Record<string, unknown>;
  const ent = c.entidad as { tipo?: unknown; id?: unknown } | undefined;
  const contexto: ContextoPagina = {
    ruta: typeof c.ruta === 'string' ? c.ruta.slice(0, 200) : '/',
    entidad: ent && typeof ent.tipo === 'string' && TIPOS_ENTIDAD.includes(ent.tipo) && typeof ent.id === 'string'
      ? { tipo: ent.tipo as NonNullable<ContextoPagina['entidad']>['tipo'], id: ent.id.slice(0, 40) }
      : undefined,
    interaccion: c.interaccion,
  };
  return { pregunta: typeof b.pregunta === 'string' ? b.pregunta : '', historial, contexto, sesion: b.sesion === true };
}

/** Acepta la interacción enviada por el navegador solo si tiene la forma esperada. */
function interaccionValida(x: unknown, id?: string): Interaccion | undefined {
  if (!x || typeof x !== 'object') return undefined;
  const i = x as Interaccion;
  const ok = typeof i.id === 'string' && typeof i.nombre === 'string' && typeof i.entidadId === 'string' && typeof i.flujo === 'string' &&
    Array.isArray(i.aliados) && Array.isArray(i.historial) && Array.isArray(i.entidadesSecundarias);
  return ok && (!id || i.id === id) ? i : undefined;
}

export async function atenderChat(peticion: PeticionChat, deps: DepsChat): Promise<RespuestaChat> {
  const inicio = Date.now();
  const { pregunta, historial, contexto, sesion } = peticion;
  const registrar = (datos: Omit<Parameters<NonNullable<Repositorio['registrarUso']>>[0], 'ms' | 'conSesion'>) =>
    deps.repo.registrarUso?.({ ...datos, ms: Date.now() - inicio, conSesion: sesion }).catch(() => {});

  // 1. Guardián
  const v = revisar(pregunta, sesion);
  if (v.respuesta) {
    registrar({ agentes: [], herramientas: [], bloqueo: v.bloqueo ?? 'saludo' });
    return v.respuesta;
  }

  // 2. Enrutador
  const ruta = await enrutar(pregunta, historial, contexto, deps.llm);
  if (ruta.fueraDeAlcance) {
    registrar({ agentes: [], herramientas: [], bloqueo: 'fuera_de_tema' });
    return {
      texto: ['Eso no lo puedo resolver: solo respondo sobre GLOBO, la agenda internacional de Bogotá, oportunidades, noticias, índices y el uso de la plataforma.'],
      sugerencias: SUGERENCIAS_GENERALES.slice(0, 3),
      origen: { tipo: 'guardian' },
    };
  }
  const defs = ruta.agentes.map((id) => AGENTES[id]);
  const permitidos = defs.filter((d) => !d.requiereSesion || sesion);
  if (!permitidos.length) {
    registrar({ agentes: ruta.agentes, herramientas: [], bloqueo: 'requiere_sesion' });
    return {
      texto: ['Ese análisis es de uso interno de la Administración Distrital. Inicia sesión para consultarlo.', 'Mientras tanto puedo ayudarte con oportunidades, noticias, cifras públicas e índices.'],
      enlaces: [{ label: 'Iniciar sesión', to: '/ingresar' }],
      sugerencias: SUGERENCIAS_GENERALES.slice(0, 3),
      origen: { tipo: 'guardian' },
    };
  }
  if (!deps.llm.disponible) throw new SinModeloError('No hay proveedores de IA configurados');

  // 3. Agentes en paralelo
  const ctx = {
    repo: deps.repo,
    hoy: deps.config.hoy(),
    sesion,
    contexto,
    interaccionContexto: contexto.entidad?.tipo === 'interaccion' ? interaccionValida(contexto.interaccion, contexto.entidad.id) : undefined,
  };
  const resultados = await Promise.allSettled(permitidos.map((def) => ejecutarAgente(def, { pregunta, historial, ctx }, { llm: deps.llm, maxPasos: deps.config.maxPasosAgente })));
  const ok = resultados.filter((r): r is PromiseFulfilledResult<SalidaAgente> => r.status === 'fulfilled').map((r) => r.value);
  if (!ok.length) {
    const err = (resultados[0] as PromiseRejectedResult).reason as Error;
    registrar({ agentes: ruta.agentes, herramientas: [], error: err?.message ?? 'error' });
    throw err;
  }

  // 4. Ensamblador
  const tarjetas = unirTarjetas(ok.map((s) => s.tarjetas));
  const dominios = dominiosDe(tarjetas);
  const texto = ok.length === 1
    ? limpiarTexto(ok[0].texto, dominios)
    : ok.flatMap((s) => [`${s.agente.nombre}:`, ...limpiarTexto(s.texto, dominios, 8)]);
  const omitidos = defs.filter((d) => !permitidos.includes(d));
  if (omitidos.length) texto.push(`La parte de ${omitidos.map((d) => d.nombre.toLowerCase()).join(' y ')} requiere iniciar sesión.`);

  const principal = ok[0];
  registrar({
    agentes: ok.map((s) => s.agente.id), herramientas: ok.flatMap((s) => s.herramientas), proveedor: principal.proveedor, modelo: principal.modelo,
    tokensEntrada: ok.reduce((n, s) => n + s.tokens.entrada, 0), tokensSalida: ok.reduce((n, s) => n + s.tokens.salida, 0),
  });
  return {
    texto,
    tarjetas: tarjetas.length ? tarjetas : undefined,
    enlaces: unirEnlaces(ok.map((s) => s.enlaces)),
    sugerencias: principal.agente.sugerencias(sesion).filter((s) => s.toLowerCase() !== pregunta.toLowerCase()).slice(0, 3),
    fuente: [...new Set(ok.map((s) => s.agente.fuente))].join(' · '),
    agentes: ok.map((s) => s.agente.id),
    origen: { tipo: 'ia', proveedor: principal.proveedor, modelo: principal.modelo },
  };
}
