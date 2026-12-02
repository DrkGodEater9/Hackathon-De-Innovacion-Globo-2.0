// Catálogo de datos abiertos de GLOBO. Solo se publican campos NO reservados y sin datos personales: cada conjunto declara una lista fija de
// campos (lista blanca), así que un campo nuevo en los datos internos nunca sale por accidente. Lógica pura: la usan la página de datos
// abiertos, las descargas y la API pública de solo lectura.

import { ALIADOS, aliadoPorId, ENTIDADES, entidadPorId, FLUJO, paisPorIso, type EstadoFlujo } from '../data/catalogos';
import { INDICES, tendencia } from '../data/indices';
import { HOY } from '../data/radar';
import type { Interaccion } from '../data/types';
import { norm, valorCopInteraccion } from './format';
import { OFERTAS } from './oferta';
import { REGION_MULTILATERAL, REGIONES, resolverRegiones } from './regiones';

export type TipoCampo = 'texto' | 'numero' | 'fecha' | 'lista';
export interface Campo { nombre: string; tipo: TipoCampo; descripcion: string }
export type Valor = string | number | null;
export type Fila = Record<string, Valor>;

export const LICENCIA = { nombre: 'Creative Commons Atribución 4.0 Internacional (CC BY 4.0)', url: 'https://creativecommons.org/licenses/by/4.0/deed.es', sigla: 'CC BY 4.0' } as const;
export const FECHA_CORTE = HOY;
export const VERSION_API = 'v1';
/** Campos que se separan con «; » dentro de una celda (listas). */
export const SEPARADOR_LISTA = '; ';

/** Los datos internos que alimentan los conjuntos. Las interacciones las pone quien llama (la tienda del navegador o la base de referencia). */
export interface Contexto { interacciones: Interaccion[] }

export type Filtro = 'anio' | 'region' | 'pais' | 'sector' | 'entidad' | 'estado' | 'flujo';
export const FILTROS: Record<Filtro, string> = {
  anio: 'Año de registro (AAAA). Varios separados por coma.',
  region: 'Región del aliado: América del Norte, América Latina y el Caribe, Asia y Pacífico, Europa, Medio Oriente y África o Multilateral (acepta sinónimos como «Asia» o «Latinoamérica»).',
  pais: 'País del aliado, por nombre o código numérico ISO 3166.',
  sector: 'Sector distrital (por ejemplo, Movilidad).',
  entidad: 'Entidad distrital, por sigla, nombre o código (EN-01…).',
  estado: 'Estado de ejecución (Vigente, Terminado, Propuesta / aplicación / introducción, No aceptado).',
  flujo: 'Estado del flujo de aprobación: en diligenciamiento, en revisión CDRI, en revisión Admin, devuelta con observaciones o aprobada.',
};

export interface Conjunto {
  id: string;
  nombre: string;
  descripcion: string;
  campos: Campo[];
  /** Filtros que acepta (los mismos de la interfaz). */
  filtros: Filtro[];
  frecuencia: string;
  /** Qué se deja por fuera por ser personal o reservado. */
  excluidos: string[];
  filas(ctx: Contexto): Fila[];
}

const C = (nombre: string, tipo: TipoCampo, descripcion: string): Campo => ({ nombre, tipo, descripcion });
const unir = (xs: string[]) => xs.join(SEPARADOR_LISTA);
const paisesDe = (i: Interaccion) => [...new Set(i.aliados.flatMap((a) => { const p = aliadoPorId.get(a.aliadoId)?.pais; return p ? [paisPorIso.get(p)?.nombre ?? p] : []; }))];
const regionesDe = (i: Interaccion) => [...new Set(i.aliados.map((a) => { const p = aliadoPorId.get(a.aliadoId)?.pais; return p ? paisPorIso.get(p)?.region ?? '—' : REGION_MULTILATERAL; }))];

const CAMPOS_INTERACCION: Campo[] = [
  C('id', 'texto', 'Identificador de la interacción (AAAA-NNNN).'), C('fecha_registro', 'fecha', 'Fecha de registro (AAAA-MM-DD).'), C('anio', 'numero', 'Año de registro.'),
  C('entidad', 'texto', 'Entidad distrital principal.'), C('sigla_entidad', 'texto', 'Sigla de la entidad distrital principal.'), C('sector', 'texto', 'Sector distrital de la entidad principal.'),
  C('entidades_participantes', 'lista', 'Otras entidades distritales participantes (separadas por «; »).'),
  C('categoria', 'texto', 'Categoría de la tipología de interacciones.'), C('tipo_interaccion', 'texto', 'Tipo de interacción dentro de la categoría.'),
  C('nombre', 'texto', 'Nombre de la interacción.'), C('descripcion', 'texto', 'Descripción de la interacción.'),
  C('estado_flujo', 'texto', 'Estado en el flujo de aprobación (aprobada o en proceso).'), C('estado_ejecucion', 'texto', 'Estado de ejecución (vigente, terminado…).'),
  C('tipo_instrumento', 'texto', 'Documento que formaliza la relación, si existe.'), C('formalizacion', 'texto', 'Estado de la formalización (con formalización, en trámite…).'),
  C('objetivo_pdd', 'texto', 'Objetivo del Plan Distrital de Desarrollo.'), C('programa_pdd', 'texto', 'Programa del Plan Distrital de Desarrollo.'),
  C('politica_publica', 'texto', 'Política pública a la que aporta.'), C('ods', 'texto', 'Objetivo de Desarrollo Sostenible principal.'),
  C('paises', 'lista', 'Países de los aliados (separados por «; »).'), C('regiones', 'lista', 'Regiones de los aliados (separadas por «; »).'), C('aliados', 'lista', 'Aliados internacionales (separados por «; »).'),
  C('numero_aliados', 'numero', 'Cantidad de aliados.'), C('valor_total_cop', 'numero', 'Valor total de los aportes monetarios en pesos colombianos (tasa de referencia); vacío si no hay aporte monetario.'),
];
const filaInteraccion = (i: Interaccion): Fila => {
  const e = entidadPorId.get(i.entidadId);
  const valor = valorCopInteraccion(i);
  return {
    id: i.id, fecha_registro: i.fechaRegistro, anio: Number(i.fechaRegistro.slice(0, 4)), entidad: e?.nombre ?? i.entidadId, sigla_entidad: e?.sigla ?? '', sector: e?.sector ?? '', entidades_participantes: unir(i.entidadesSecundarias.map((id) => entidadPorId.get(id)?.nombre ?? id)),
    categoria: i.tipoAccion, tipo_interaccion: i.tipoColaboracion, nombre: i.nombre, descripcion: i.descripcion, estado_flujo: FLUJO[i.flujo], estado_ejecucion: i.estado,
    tipo_instrumento: i.tipoInstrumento, formalizacion: i.formalizacion, objetivo_pdd: i.objetivoPDD, programa_pdd: i.programa, politica_publica: i.politica, ods: i.ods,
    paises: unir(paisesDe(i)), regiones: unir(regionesDe(i)), aliados: unir(i.aliados.map((a) => aliadoPorId.get(a.aliadoId)?.nombre ?? a.aliadoId)),
    numero_aliados: i.aliados.length, valor_total_cop: valor > 0 ? Math.round(valor) : null,
  };
};
const conteoPor = (its: Interaccion[], claves: (i: Interaccion) => string[]) => { const m = new Map<string, number>(); for (const i of its) for (const k of new Set(claves(i))) m.set(k, (m.get(k) ?? 0) + 1); return m; };
const esInstrumento = (i: Interaccion) => i.tipoInstrumento !== 'Sin tipo de instrumento';

const EXCLUIDOS_INTERACCION = ['Historial de cambios (incluye el nombre de quien hizo cada cambio)', 'Origen de la interacción en el Vigía', 'Datos de usuarios y cuentas'];

export const CONJUNTOS: Conjunto[] = [
  {
    id: 'interacciones', nombre: 'Interacciones internacionales', frecuencia: 'Diaria (cada vez que cambia el registro)', excluidos: EXCLUIDOS_INTERACCION,
    descripcion: 'Todas las interacciones internacionales de Bogotá registradas por las entidades distritales, aprobadas o en proceso (el estado va en cada fila), con su aliado, impacto en el Plan de Desarrollo y avance.',
    campos: CAMPOS_INTERACCION, filtros: ['anio', 'region', 'pais', 'sector', 'entidad', 'estado', 'flujo'], filas: (ctx) => ctx.interacciones.map(filaInteraccion),
  },
  {
    id: 'aliados', nombre: 'Aliados internacionales', frecuencia: 'Mensual', excluidos: ['Contactos de personas en las organizaciones aliadas'],
    descripcion: 'Organizaciones aliadas de Bogotá (gobiernos locales, organismos multilaterales, academia, empresas y organizaciones sociales) y cuántas interacciones registradas tienen.',
    campos: [C('id', 'texto', 'Identificador del aliado.'), C('nombre', 'texto', 'Nombre de la organización.'), C('naturaleza', 'texto', 'Naturaleza del aliado (academia, empresa, gobierno local…).'), C('pais', 'texto', 'País; vacío si es un organismo multilateral sin país.'), C('region', 'texto', 'Región del aliado.'), C('interacciones', 'numero', 'Interacciones registradas con este aliado.')],
    filtros: ['region', 'pais'],
    filas: (ctx) => { const n = conteoPor(ctx.interacciones, (i) => i.aliados.map((a) => a.aliadoId)); return ALIADOS.map((a) => ({ id: a.id, nombre: a.nombre, naturaleza: a.naturaleza, pais: a.pais ? paisPorIso.get(a.pais)?.nombre ?? a.pais : null, region: a.pais ? paisPorIso.get(a.pais)?.region ?? '—' : REGION_MULTILATERAL, interacciones: n.get(a.id) ?? 0 })); },
  },
  {
    id: 'instrumentos', nombre: 'Instrumentos de cooperación', frecuencia: 'Diaria (cada vez que cambia el registro)', excluidos: EXCLUIDOS_INTERACCION,
    descripcion: 'Interacciones que se formalizan con un instrumento (convenio, memorando, acuerdo…) y el estado de esa formalización.',
    campos: [C('id', 'texto', 'Identificador de la interacción.'), C('nombre', 'texto', 'Nombre de la interacción.'), C('tipo_instrumento', 'texto', 'Tipo de instrumento.'), C('formalizacion', 'texto', 'Estado de la formalización.'), C('entidad', 'texto', 'Entidad distrital principal.'), C('entidades_participantes', 'lista', 'Otras entidades distritales participantes (separadas por «; »).'), C('sector', 'texto', 'Sector distrital.'), C('paises', 'lista', 'Países de los aliados.'), C('regiones', 'lista', 'Regiones de los aliados.'), C('anio', 'numero', 'Año de registro.'), C('estado_ejecucion', 'texto', 'Estado de ejecución.'), C('estado_flujo', 'texto', 'Estado en el flujo de aprobación.')],
    filtros: ['anio', 'region', 'pais', 'sector', 'entidad', 'estado', 'flujo'],
    filas: (ctx) => ctx.interacciones.filter(esInstrumento).map(filaInteraccion).map((f) => ({ id: f.id, nombre: f.nombre, tipo_instrumento: f.tipo_instrumento, formalizacion: f.formalizacion, entidad: f.entidad, entidades_participantes: f.entidades_participantes, sector: f.sector, paises: f.paises, regiones: f.regiones, anio: f.anio, estado_ejecucion: f.estado_ejecucion, estado_flujo: f.estado_flujo })),
  },
  {
    id: 'entidades', nombre: 'Entidades distritales', frecuencia: 'Trimestral', excluidos: ['Usuarios, enlaces y correos de las entidades'],
    descripcion: 'Entidades del Distrito que registran interacciones, con su sector y cuántas han registrado como entidad principal.',
    campos: [C('id', 'texto', 'Identificador de la entidad.'), C('nombre', 'texto', 'Nombre de la entidad.'), C('sigla', 'texto', 'Sigla.'), C('sector', 'texto', 'Sector distrital.'), C('interacciones', 'numero', 'Interacciones registradas como entidad principal.')],
    filtros: ['sector', 'entidad'],
    filas: (ctx) => { const n = conteoPor(ctx.interacciones, (i) => [i.entidadId]); return ENTIDADES.map((e) => ({ id: e.id, nombre: e.nombre, sigla: e.sigla, sector: e.sector, interacciones: n.get(e.id) ?? 0 })); },
  },
  {
    id: 'indices', nombre: 'Índices internacionales', frecuencia: 'Anual (cuando cada organización publica su edición)', excluidos: [],
    descripcion: 'Índices internacionales en los que se sigue la posición de Bogotá (o de Colombia, en los nacionales). Las posiciones son ilustrativas en este prototipo.',
    campos: [C('id', 'texto', 'Identificador del índice.'), C('nombre', 'texto', 'Nombre del índice.'), C('organizacion', 'texto', 'Organización que lo publica.'), C('dimension', 'texto', 'Dimensión que mide.'), C('alcance', 'texto', 'Ciudad o país.'), C('sectores', 'lista', 'Sectores del Distrito que pueden moverlo.'), C('ciudades_evaluadas', 'numero', 'Ciudades (o países) evaluados.'), C('ultima_edicion', 'texto', 'Año de la última edición.'), C('ultima_posicion', 'numero', 'Puesto en la última edición (ilustrativo).'), C('posicion_anterior', 'numero', 'Puesto en la edición anterior (ilustrativo).'), C('url', 'texto', 'Enlace oficial.')],
    filtros: ['sector'],
    filas: () => INDICES.map((ix) => { const t = tendencia(ix); return { id: ix.id, nombre: ix.nombre, organizacion: ix.organizacion, dimension: ix.dimension, alcance: ix.alcance, sectores: unir(ix.sectores), ciudades_evaluadas: ix.ciudades, ultima_edicion: t.anio, ultima_posicion: t.ult, posicion_anterior: t.prev, url: ix.url }; }),
  },
  {
    id: 'oportunidades', nombre: 'Oportunidades internacionales', frecuencia: 'Semanal (con el Boletín de Oferta Internacional)', excluidos: [],
    descripcion: 'Convocatorias, becas, subvenciones y premios del Boletín de Oferta Internacional para Bogotá, con su estado, país, tema y enlace oficial.',
    campos: [C('id', 'texto', 'Identificador de la oferta.'), C('nombre', 'texto', 'Nombre de la oferta.'), C('tipo', 'texto', 'Tipo (educación y becas, subvenciones, convocatorias, premios).'), C('cierre', 'fecha', 'Fecha de cierre (AAAA-MM-DD).'), C('estado', 'texto', 'Abierta, por cerrar o cerrada a la fecha de corte.'), C('oferentes', 'lista', 'Organizaciones que la ofrecen.'), C('paises', 'lista', 'Países relacionados.'), C('regiones', 'lista', 'Regiones relacionadas.'), C('temas', 'lista', 'Temas.'), C('modalidad', 'texto', 'Virtual, presencial o no indica.'), C('financiacion', 'texto', 'Con financiación, sin financiación o no informa.'), C('url', 'texto', 'Enlace oficial.')],
    filtros: ['region', 'pais', 'estado'],
    filas: () => OFERTAS.map((o) => ({ id: o.id, nombre: o.n, tipo: o.t, cierre: o.f, estado: o.estado, oferentes: unir(o.oferentes), paises: unir(o.paises.map((p) => paisPorIso.get(p)?.nombre ?? p)), regiones: unir([...new Set(o.paises.map((p) => paisPorIso.get(p)?.region ?? '—'))]), temas: unir(o.temas), modalidad: o.modalidad, financiacion: o.financiacion, url: o.u })),
  },
];

export const conjuntoPorId = new Map(CONJUNTOS.map((c) => [c.id, c]));

/** Lo que NO se publica y por qué (todo es personal o reservado). */
export const NO_PUBLICADOS = [
  { nombre: 'Usuarios y cuentas de la plataforma', motivo: 'Datos personales (Ley 1581 de 2012).' },
  { nombre: 'Historial de cambios con nombres de personas', motivo: 'Datos personales: la trazabilidad pública muestra solo el rol y la entidad.' },
  { nombre: 'Buzón de sugerencias y registros de interesados', motivo: 'Datos personales (nombre y correo).' },
  { nombre: 'Mediciones de uso de la plataforma', motivo: 'Solo se usan agregadas, en la vista interna.' },
] as const;

export interface Apertura { abiertos: number; noReservados: number; reservados: number; formatos: string[]; porcentaje: number }
/** Indicador 3: conjuntos no reservados que se publican en formatos abiertos, sobre el total de conjuntos no reservados. */
export function resumenApertura(): Apertura {
  const abiertos = CONJUNTOS.length;
  const noReservadosSinPublicar = 0; // todo lo que no se publica es personal o reservado (ver NO_PUBLICADOS)
  const noReservados = abiertos + noReservadosSinPublicar;
  return { abiertos, noReservados, reservados: NO_PUBLICADOS.length, formatos: ['CSV', 'JSON'], porcentaje: Math.round((abiertos / noReservados) * 100) };
}

// ---------- Filtros ----------

export class ErrorFiltro extends Error {
  constructor(public codigo: 'parametro_desconocido' | 'filtro_no_soportado' | 'valor_invalido', mensaje: string, public detalle?: unknown) { super(mensaje); }
}

const lista = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean);
const celda = (f: Fila, k: string) => String(f[k] ?? '');
const separar = (f: Fila, k: string) => celda(f, k).split(SEPARADOR_LISTA.trim()).map((x) => x.trim()).filter(Boolean);

/** Valida los filtros contra el conjunto y devuelve la función que decide si una fila cumple. Lanza ErrorFiltro si algo no es válido. */
export function crearFiltro(c: Conjunto, params: Record<string, string>): (f: Fila) => boolean {
  const reglas: ((f: Fila) => boolean)[] = [];
  for (const [k, v] of Object.entries(params)) {
    if (!(k in FILTROS)) throw new ErrorFiltro('parametro_desconocido', `El parámetro «${k}» no existe.`, { filtros_de_este_conjunto: c.filtros });
    if (!c.filtros.includes(k as Filtro)) throw new ErrorFiltro('filtro_no_soportado', `El conjunto «${c.id}» no se puede filtrar por «${k}».`, { filtros_de_este_conjunto: c.filtros });
    const valores = lista(v);
    if (!valores.length) throw new ErrorFiltro('valor_invalido', `El filtro «${k}» está vacío.`);
    switch (k as Filtro) {
      case 'anio': {
        const malos = valores.filter((x) => !/^\d{4}$/.test(x));
        if (malos.length) throw new ErrorFiltro('valor_invalido', `«anio» debe ser un año de 4 cifras (por ejemplo, 2025); recibí «${malos[0]}».`);
        reglas.push((f) => valores.includes(celda(f, 'anio')));
        break;
      }
      case 'region': {
        const regiones = valores.map((x) => resolverRegiones([x])[0]);
        const mala = valores.find((_, i) => !regiones[i]);
        if (mala) throw new ErrorFiltro('valor_invalido', `No reconozco la región «${mala}».`, { regiones_validas: REGIONES });
        reglas.push((f) => separar(f, 'regiones').some((r) => regiones.includes(r as never)) || (c.id === 'aliados' && regiones.includes(celda(f, 'region') as never)));
        break;
      }
      case 'pais': {
        const nombres = valores.map((x) => { const iso = paisPorIso.get(x.replace(/^0+/, '').padStart(3, '0')); return norm(iso ? iso.nombre : x); });
        const conocidos = new Set([...paisPorIso.values()].map((p) => norm(p.nombre)));
        const malo = nombres.findIndex((n) => !conocidos.has(n));
        if (malo >= 0) throw new ErrorFiltro('valor_invalido', `No reconozco el país «${valores[malo]}». Usa el nombre o el código numérico ISO 3166.`);
        reglas.push((f) => separar(f, 'paises').some((p) => nombres.includes(norm(p))) || nombres.includes(norm(celda(f, 'pais'))));
        break;
      }
      case 'sector': {
        const s = valores.map(norm);
        reglas.push((f) => s.includes(norm(celda(f, 'sector'))) || separar(f, 'sectores').some((x) => s.includes(norm(x))));
        break;
      }
      case 'entidad': {
        const ent = valores.map((x) => { const e = ENTIDADES.find((y) => norm(y.sigla) === norm(x) || norm(y.nombre) === norm(x) || y.id.toLowerCase() === x.toLowerCase()); return e; });
        const mala = valores.find((_, i) => !ent[i]);
        if (mala) throw new ErrorFiltro('valor_invalido', `No reconozco la entidad «${mala}». Usa la sigla, el nombre o el código (EN-01…).`);
        // Igual que en la interfaz: cuenta tanto a la entidad principal como a las que participan.
        reglas.push((f) => ent.some((e) => e && (norm(celda(f, 'entidad')) === norm(e.nombre) || celda(f, 'id') === e.id || separar(f, 'entidades_participantes').some((x) => norm(x) === norm(e.nombre)))));
        break;
      }
      // En las oportunidades «estado» es el de la oferta (abierta, por cerrar, cerrada); en las demás, el de ejecución.
      case 'estado': reglas.push((f) => valores.map(norm).includes(norm(celda(f, c.id === 'oportunidades' ? 'estado' : 'estado_ejecucion')))); break;
      case 'flujo': {
        const flujos = valores.map((x) => (Object.keys(FLUJO) as EstadoFlujo[]).find((k2) => norm(k2) === norm(x) || norm(FLUJO[k2]) === norm(x)));
        const malo = valores.find((_, i) => !flujos[i]);
        if (malo) throw new ErrorFiltro('valor_invalido', `No reconozco el estado de flujo «${malo}».`, { valores_validos: Object.keys(FLUJO) });
        reglas.push((f) => flujos.some((k2) => k2 && celda(f, 'estado_flujo') === FLUJO[k2]));
        break;
      }
    }
  }
  return (f) => reglas.every((r) => r(f));
}

export function filasDe(c: Conjunto, ctx: Contexto, params: Record<string, string> = {}): Fila[] {
  return c.filas(ctx).filter(crearFiltro(c, params));
}

// ---------- Formatos de descarga ----------

const esc = (v: Valor) => { const s = v === null ? '' : String(v); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
/** CSV estándar (RFC 4180): separado por comas, UTF-8 con BOM para que Excel lo abra con tildes. */
export function aCsvAbierto(c: Conjunto, filas: Fila[]): string {
  const cols = c.campos.map((x) => x.nombre);
  return '﻿' + [cols.join(','), ...filas.map((f) => cols.map((k) => esc(f[k] ?? null)).join(','))].join('\r\n') + '\r\n';
}
export const aJson = (c: Conjunto, filas: Fila[]) => JSON.stringify({ conjunto: c.id, fecha_corte: FECHA_CORTE, licencia: LICENCIA.sigla, total: filas.length, datos: filas }, null, 2);
