// Vigía internacional: reglas compartidas por la página, el agente (agente/vigia) y las pruebas.
// - Validación en el servidor de la salida del modelo (plan §4.1): programas, metas, aliado, evidencia literal.
// - Clasificación por palabras contra el Plan de Desarrollo (respaldo sin IA y prefiltro barato).
// - Modelo único de «hallazgo» para el radar, el boletín y lo que trae el Vigía.
// No importa React: corre en el navegador, Node y Deno.

import { ALIADOS } from '../data/catalogos';
import metasJson from '../data/metas_pdd.json';
import { OBJETIVOS, PROGRAMAS, PROGRAMAS_DE_PROYECTO, programaPorCodigo } from '../data/pdd';
import type { Noticia } from '../data/radar';
import {
  enDominio, FUENTES_VIGIA, HALLAZGOS_SIMULADOS, type ClasificacionCruda, type Elegibilidad, type FuenteVigia, type HallazgoCrudo,
  type SubtipoHallazgo, type TipoHallazgo,
} from '../data/vigia';
import type { Oferta } from './oferta';

export interface MetaPDD { id: number; objetivo: number; programa: number | null; sector: string; meta: string; indicador: string | null; lineaBase: number | null; metaCuatrienio: number | null }
export const METAS: MetaPDD[] = (metasJson as { metas: MetaPDD[] }).metas;
export const metaPorId = new Map(METAS.map((m) => [m.id, m]));

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------- Prefiltro y clasificación por palabras ----------

/** Cada clave coincide al comienzo de una palabra (así «arte» no coincide dentro de «parte», pero «migrant» sí con «migrantes»). */
const RE_PROGRAMA = PROGRAMAS.map((p) => ({ p, re: p.claves.map((k) => new RegExp(`(^|[^a-z0-9])${escapar(norm(k))}`)) }));
const RE_CIUDAD = /(^|[^a-z])(bogota|ciudad(es)?|cit(y|ies)|alcald|mayor|municip|local government|gobiernos? locales?|subnacional|subnational|america latina|latin america|latinoamerica|colombia)/;
/** ¿El texto habla de Bogotá, de ciudades, de América Latina o de Colombia? (Prefiltro sin IA del radar.) */
export const mencionaCiudad = (texto: string) => RE_CIUDAD.test(norm(texto));

export interface ClasificacionPalabras { objetivo: number | null; programas: number[]; metas: number[]; relevancia: number; aciertos: number }

/** Programas del plan que menciona un texto, por número de coincidencias. */
export function programasPorPalabras(texto: string, max = 3) {
  const t = norm(texto);
  return RE_PROGRAMA
    .map(({ p, re }) => ({ codigo: p.codigo, n: re.filter((r) => r.test(t)).length }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.codigo - b.codigo)
    .slice(0, max);
}

/** Prefiltro (plan §4, paso 4): ¿vale la pena gastar IA en este texto? */
export function pasaPrefiltro(texto: string) {
  return programasPorPalabras(texto, 1).length > 0 && RE_CIUDAD.test(norm(texto));
}

/** Clasificación sin IA: programas por palabras, metas del programa 22 por tipo, relevancia aproximada. */
export function clasificarPorPalabras(texto: string, extra: { tipo?: TipoHallazgo; esAliado?: boolean } = {}): ClasificacionPalabras {
  const progs = programasPorPalabras(texto);
  const programas = progs.map((p) => p.codigo);
  const aciertos = progs.reduce((s, p) => s + p.n, 0);
  const metas = new Set<number>();
  const t = norm(texto);
  if (/bilingu|ingles|english/.test(t)) metas.add(221);
  if (/red de ciudades|city network|hermanamiento|sister cit|memorando|memorandum|convenio/.test(t)) metas.add(223);
  if (programas.includes(14) && /internacional|international|festival|residenc/.test(t)) metas.add(224);
  if (/congreso|congress|cumbre|summit|feria|fair/.test(t)) metas.add(191);
  let relevancia = 15 + Math.min(aciertos, 5) * 9;
  if (RE_CIUDAD.test(t)) relevancia += 15;
  if (extra.tipo && extra.tipo !== 'noticia') relevancia += 8;
  if (extra.esAliado) relevancia += 7;
  return { objetivo: programas.length ? programaPorCodigo.get(programas[0])!.objetivo : null, programas, metas: [...metas], relevancia: Math.min(relevancia, 85), aciertos };
}

// ---------- Validación de la salida del modelo (plan §4.1) ----------

export interface ClasificacionValidada extends Omit<ClasificacionCruda, 'aliado'> {
  aliado: string | null;
  /** true si alguna regla quitó datos o la evidencia no aparece en el texto. */
  revisar: boolean;
  avisos: string[];
}

const NOMBRES_ALIADOS = new Set(ALIADOS.map((a) => a.nombre));
const SUBTIPOS: SubtipoHallazgo[] = ['fondo', 'beca', 'convocatoria', 'premio', 'evento', 'llamado_red', 'anuncio', 'nota'];
const TIPOS: TipoHallazgo[] = ['noticia', 'oportunidad', 'evento', 'premio', 'red'];
const ELEGIBILIDADES: Elegibilidad[] = ['si', 'posible', 'no', 'no_dice'];

/**
 * Reglas del servidor, no del prompt: el modelo no puede inventar programas, metas, aliados ni cierres.
 * - Programas: solo códigos 1–38. Metas: solo las cargadas del Anexo 4.
 * - Aliado: nombre EXACTO del catálogo o null.
 * - Evidencia: debe aparecer literalmente en el texto recolectado; si no, la relevancia baja a la mitad y se marca para revisión.
 * - Cierre: solo fechas AAAA-MM-DD válidas.
 */
export function validarClasificacion(c: Partial<ClasificacionCruda>, textoFuente: string): ClasificacionValidada {
  const avisos: string[] = [];
  const pddIn = c.pdd ?? { objetivo: null, programas: [], metas: [] };
  const programasIn = Array.isArray(pddIn.programas) ? pddIn.programas.map(Number) : [];
  const programas = programasIn.filter((p) => programaPorCodigo.has(p));
  if (programas.length !== programasIn.length) avisos.push(`Programas fuera del plan descartados: ${programasIn.filter((p) => !programaPorCodigo.has(p)).join(', ')}`);
  const metasIn = Array.isArray(pddIn.metas) ? pddIn.metas.map(Number) : [];
  const metas = metasIn.filter((m) => metaPorId.has(m));
  if (metas.length !== metasIn.length) avisos.push(`Metas inexistentes descartadas: ${metasIn.filter((m) => !metaPorId.has(m)).join(', ')}`);
  const objetivoIn = Number(pddIn.objetivo);
  const objetivo = OBJETIVOS.some((o) => o.codigo === objetivoIn) ? objetivoIn : programas.length ? programaPorCodigo.get(programas[0])!.objetivo : null;
  const aliado = c.aliado && NOMBRES_ALIADOS.has(c.aliado) ? c.aliado : null;
  if (c.aliado && !aliado) avisos.push(`«${c.aliado}» no está en el catálogo de aliados`);
  const cierre = typeof c.cierre === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(c.cierre) && !Number.isNaN(Date.parse(c.cierre)) ? c.cierre : null;
  if (c.cierre && !cierre) avisos.push('Fecha de cierre no válida');
  let relevancia = Math.max(0, Math.min(100, Math.round(Number(c.relevancia) || 0)));
  const evidencia = (c.evidencia ?? '').trim();
  const literal = evidencia.length >= 8 && norm(textoFuente).includes(norm(evidencia));
  if (!literal) {
    relevancia = Math.round(relevancia / 2);
    avisos.push('La evidencia no aparece literalmente en el texto de la fuente: relevancia a la mitad');
  }
  return {
    relevante: c.relevante !== false,
    tipo: TIPOS.includes(c.tipo as TipoHallazgo) ? (c.tipo as TipoHallazgo) : 'noticia',
    subtipo: SUBTIPOS.includes(c.subtipo as SubtipoHallazgo) ? (c.subtipo as SubtipoHallazgo) : 'nota',
    organizacion: (c.organizacion ?? '').toString().slice(0, 160) || 'Sin identificar',
    aliado,
    paises: Array.isArray(c.paises) ? c.paises.map(String).slice(0, 6) : [],
    pdd: { objetivo, programas, metas, proyecto_estrategico: c.pdd?.proyecto_estrategico ?? null },
    cierre,
    elegibilidad_bogota: ELEGIBILIDADES.includes(c.elegibilidad_bogota as Elegibilidad) ? (c.elegibilidad_bogota as Elegibilidad) : 'no_dice',
    publico: Array.isArray(c.publico) ? c.publico.map(String).slice(0, 6) : [],
    relevancia,
    justificacion: (c.justificacion ?? '').toString().slice(0, 400),
    evidencia: literal ? evidencia.slice(0, 220) : evidencia.slice(0, 220),
    resumen: (c.resumen ?? '').toString().slice(0, 400),
    lectura: (c.lectura ?? '').toString().slice(0, 400),
    revisar: avisos.length > 0,
    avisos,
  };
}

// ---------- Deduplicación (plan §4, paso 3) ----------

const bigramas = (s: string) => {
  const t = norm(s).replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const out = new Map<string, number>();
  for (let i = 0; i < t.length - 1; i++) { const b = t.slice(i, i + 2); out.set(b, (out.get(b) ?? 0) + 1); }
  return out;
};
/** Similitud de Dice entre dos titulares (0 a 1). */
export function similitud(a: string, b: string) {
  const A = bigramas(a), B = bigramas(b);
  let inter = 0, ta = 0, tb = 0;
  A.forEach((n, k) => { ta += n; inter += Math.min(n, B.get(k) ?? 0); });
  B.forEach((n) => { tb += n; });
  return ta + tb ? (2 * inter) / (ta + tb) : 0;
}
export const UMBRAL_DUPLICADO = 0.8;
/** ¿Es repetido? Misma URL o titular casi igual a uno de los últimos 30 días. */
export const esDuplicado = (item: { url: string; titulo: string }, previos: { url: string; titulo: string }[]) =>
  previos.some((p) => p.url === item.url || similitud(p.titulo, item.titulo) > UMBRAL_DUPLICADO);

// ---------- Modelo único de hallazgo ----------

export type OrigenHallazgo = 'vigia' | 'boletin' | 'radar' | 'simulada';
export interface Hallazgo {
  id: string;
  origen: OrigenHallazgo;
  tipo: TipoHallazgo;
  subtipo: SubtipoHallazgo;
  titulo: string;
  resumen: string;
  lectura: string;
  url: string;
  fuente: { nombre: string; categoria?: string };
  fecha: string;
  cierre: string | null;
  organizacion: string;
  aliadoId: string | null;
  esAliado: boolean;
  paises: string[];
  pdd: { objetivo: number | null; programas: number[]; metas: number[]; proyecto?: string | null };
  sectores: string[];
  elegibilidad: Elegibilidad;
  publico: string[];
  relevancia: number;
  justificacion: string;
  evidencia?: string;
  conIA: boolean;
  revisar: boolean;
  avisos: string[];
  /** Dónde se publicó (para el botón «Me interesa» de las tarjetas públicas). */
  ref: { tipo: 'noticia' | 'oferta'; id: string } | null;
}

const aliadoPorNombre = new Map(ALIADOS.map((a) => [a.nombre, a]));
const sectoresDe = (programas: number[]) => [...new Set(programas.flatMap((p) => programaPorCodigo.get(p)?.sectores ?? []))];

export interface Descartado { id: string; titulo: string; motivo: string }

/** Hallazgo del Vigía: aplica las reglas (dominio, validación, umbral) y devuelve el hallazgo o el motivo del descarte. */
export function hallazgoDeVigia(h: HallazgoCrudo, fuentes: FuenteVigia[] = FUENTES_VIGIA): Hallazgo | Descartado {
  const f = fuentes.find((x) => x.id === h.fuenteId);
  if (!f) return { id: h.id, titulo: h.titulo, motivo: 'Fuente no autorizada' };
  if (!enDominio(h.url, f.dominios)) return { id: h.id, titulo: h.titulo, motivo: `Enlace fuera de los dominios de ${f.nombre}` };
  const c = validarClasificacion(h.clasificacion, `${h.titulo} ${h.texto}`);
  return reglasFinales(armarHallazgo({ id: h.id, url: h.url, titulo: h.titulo, fecha: h.fecha }, f, c, true));
}

/** Umbral de archivo (plan §4, paso 6). */
export const RELEVANCIA_MINIMA = 30;
/** Reglas finales: no relevante o relevancia baja → descartado. */
export function reglasFinales(h: Hallazgo): Hallazgo | Descartado {
  if (h.relevancia < RELEVANCIA_MINIMA) return { id: h.id, titulo: h.titulo, motivo: `Relevancia ${h.relevancia} (< ${RELEVANCIA_MINIMA}): archivado` };
  return h;
}

/** Arma el hallazgo con una clasificación YA validada (no la vuelve a validar). */
export function armarHallazgo(item: { id: string; url: string; titulo: string; fecha: string }, f: Pick<FuenteVigia, 'nombre' | 'categoria'>, c: ClasificacionValidada, conIA: boolean): Hallazgo {
  const aliado = c.aliado ? aliadoPorNombre.get(c.aliado) : undefined;
  return {
    id: item.id, origen: 'vigia', tipo: c.tipo, subtipo: c.subtipo, titulo: item.titulo, resumen: c.resumen, lectura: c.lectura, url: item.url,
    fuente: { nombre: f.nombre, categoria: f.categoria }, fecha: item.fecha, cierre: c.cierre, organizacion: c.organizacion,
    aliadoId: aliado?.id ?? null, esAliado: !!aliado, paises: c.paises, pdd: { ...c.pdd, proyecto: c.pdd.proyecto_estrategico ?? null },
    sectores: sectoresDe(c.pdd.programas), elegibilidad: c.elegibilidad_bogota, publico: c.publico, relevancia: c.relevante ? c.relevancia : 0,
    justificacion: c.justificacion, evidencia: c.evidencia, conIA, revisar: c.revisar, avisos: c.avisos, ref: null,
  };
}

const TIPO_DE_OFERTA: Record<string, [TipoHallazgo, SubtipoHallazgo]> = {
  Premios: ['premio', 'premio'], Subvenciones: ['oportunidad', 'fondo'], 'Educación y becas': ['oportunidad', 'beca'], Convocatorias: ['oportunidad', 'convocatoria'],
};
const ELEG_DE_OFERTA = (e: string): Elegibilidad => (/Colombia|América Latina/.test(e) ? 'si' : /Global/.test(e) ? 'posible' : 'no_dice');

/** Oferta del boletín reclasificada contra el plan por palabras (plan §7: «npm run vigia:reclasificar»). */
export function hallazgoDeOferta(o: Oferta): Hallazgo {
  const [tipo, subtipo] = TIPO_DE_OFERTA[o.t] ?? ['oportunidad', 'convocatoria'];
  const c = clasificarPorPalabras(`${o.n} ${o.d}`, { tipo, esAliado: o.aliadoIds.length > 0 });
  return {
    id: o.id, origen: 'boletin', tipo, subtipo, titulo: o.n, resumen: o.d.slice(0, 280), lectura: 'Pendiente de lectura estratégica por la Consejería.', url: o.u,
    fuente: { nombre: 'Boletín de Oferta Internacional', categoria: 'distrito' }, fecha: o.f, cierre: o.f, organizacion: o.oferentes[0] ?? 'Sin identificar',
    aliadoId: o.aliadoIds[0] ?? null, esAliado: o.aliadoIds.length > 0, paises: o.paises, pdd: { objetivo: c.objetivo, programas: c.programas, metas: c.metas },
    sectores: sectoresDe(c.programas), elegibilidad: ELEG_DE_OFERTA(o.elegibilidad), publico: o.publico, relevancia: c.relevancia,
    justificacion: c.programas.length ? `Coincide por palabras con ${c.programas.map((p) => `el programa ${p}`).join(', ')}.` : 'Sin coincidencias con el plan.',
    conIA: false, revisar: false, avisos: [], ref: { tipo: 'oferta', id: o.id },
  };
}

/** Noticia del radar reclasificada contra el plan por palabras. */
export function hallazgoDeNoticia(n: Noticia): Hallazgo {
  const c = clasificarPorPalabras(`${n.titular} ${n.resumen} ${n.lectura}`, { tipo: 'noticia', esAliado: n.aliados.length > 0 });
  const programas = [...new Set([...(n.proyecto ? PROGRAMAS_DE_PROYECTO[n.proyecto] ?? [] : []), ...c.programas])].slice(0, 3);
  const aliado = n.aliados.map((a) => aliadoPorNombre.get(a)).find(Boolean);
  return {
    id: n.id, origen: n.simulada ? 'simulada' : 'radar', tipo: 'noticia', subtipo: 'nota', titulo: n.titular, resumen: n.resumen, lectura: n.lectura,
    url: n.url ?? n.fuente.url, fuente: { nombre: n.fuente.nombre }, fecha: n.fecha, cierre: null, organizacion: aliado?.nombre ?? n.fuente.nombre.replace(/^Sitio oficial: /, ''),
    aliadoId: aliado?.id ?? null, esAliado: !!aliado, paises: n.paises,
    pdd: { objetivo: programas.length ? programaPorCodigo.get(programas[0])!.objetivo : null, programas, metas: c.metas, proyecto: n.proyecto ?? null },
    sectores: sectoresDe(programas), elegibilidad: 'no_dice', publico: [], relevancia: Math.min(85, c.relevancia + (n.senal === 'oportunidad' ? 10 : 0) + (n.proyecto ? 10 : 0)),
    justificacion: programas.length ? `Relacionada con ${programas.map((p) => `el programa ${p}`).join(', ')}.` : 'Sin coincidencias con el plan.',
    conIA: false, revisar: false, avisos: [], ref: { tipo: 'noticia', id: n.id },
  };
}

export interface ResultadoVigia { hallazgos: Hallazgo[]; descartados: Descartado[] }

/**
 * Todos los hallazgos que ve la bandeja: los del Vigía (clasificados por IA y validados) + las noticias y ofertas existentes
 * (reclasificadas por palabras). Reglas: cierre vencido → descartado; los publicados por el Vigía no se duplican.
 */
export function construirHallazgos(noticias: Noticia[], ofertas: Oferta[], hoy: string, crudos: HallazgoCrudo[] = HALLAZGOS_SIMULADOS): ResultadoVigia {
  const descartados: Descartado[] = [];
  const hallazgos: Hallazgo[] = [];
  const refVigia = new Map<string, Hallazgo['ref']>();
  for (const o of ofertas) if (o.hallazgoId) refVigia.set(o.hallazgoId, { tipo: 'oferta', id: o.id });
  for (const n of noticias) if (n.hallazgoId) refVigia.set(n.hallazgoId, { tipo: 'noticia', id: n.id });

  for (const c of crudos) {
    const h = hallazgoDeVigia(c);
    if ('motivo' in h) { descartados.push(h); continue; }
    if (h.cierre && h.cierre < hoy) { descartados.push({ id: h.id, titulo: h.titulo, motivo: 'Cierre vencido' }); continue; }
    hallazgos.push({ ...h, ref: refVigia.get(h.id) ?? null });
  }
  for (const o of ofertas) {
    if (o.origen === 'vigia') continue;
    if (o.f < hoy) continue; // cerradas: quedan en el historial del boletín, no en la bandeja
    hallazgos.push(hallazgoDeOferta(o));
  }
  for (const n of noticias) if (n.origen !== 'vigia') hallazgos.push(hallazgoDeNoticia(n));
  return { hallazgos, descartados };
}

export const TIPOS_HALLAZGO: Record<TipoHallazgo, string> = { noticia: 'Noticia', oportunidad: 'Oportunidad', evento: 'Evento', premio: 'Premio', red: 'Red de ciudades' };
export const SUBTIPOS_HALLAZGO: Record<SubtipoHallazgo, string> = {
  fondo: 'Fondo', beca: 'Beca o formación', convocatoria: 'Convocatoria', premio: 'Premio', evento: 'Evento', llamado_red: 'Llamado de red', anuncio: 'Anuncio', nota: 'Nota',
};
export const ELEGIBILIDAD_TEXTO: Record<Elegibilidad, string> = { si: 'Bogotá puede aplicar', posible: 'Posiblemente elegible', no: 'No elegible', no_dice: 'No lo dice' };

// ---------- Claves del filtro ciudadano ----------
// Las publicaciones que vienen del Vigía comparten la clave del hallazgo, así el interés que se marca en la página,
// en el chat o en la bandeja es el mismo.

const crudoPorId = new Map(HALLAZGOS_SIMULADOS.map((h) => [h.id, h]));
export interface InfoInteres { clave: string; esAliado?: boolean; organizacion?: string }

export function interesDeOferta(o: Pick<Oferta, 'id' | 'hallazgoId' | 'relacion' | 'oferentes'>): InfoInteres {
  if (o.hallazgoId) {
    const c = crudoPorId.get(o.hallazgoId)?.clasificacion;
    return { clave: o.hallazgoId, esAliado: !!(c?.aliado && NOMBRES_ALIADOS.has(c.aliado)), organizacion: c?.organizacion };
  }
  const esAliado = o.relacion.startsWith('Oferente ya') ? true : o.relacion.startsWith('Oferente aún') ? false : undefined;
  return { clave: o.id, esAliado, organizacion: o.oferentes[0] };
}
export const interesDeNoticia = (n: Pick<Noticia, 'id' | 'hallazgoId' | 'aliados'>): InfoInteres => ({ clave: n.hallazgoId ?? n.id, esAliado: n.aliados.length ? true : undefined, organizacion: n.aliados[0] });
