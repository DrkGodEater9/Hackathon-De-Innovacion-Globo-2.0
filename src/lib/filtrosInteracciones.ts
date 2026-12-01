// Facetas de interacciones: las usan el listado, el dashboard de inicio y el asistente (mismos parámetros en la URL).

import {
  aliadoPorId, entidadPorId, ESTADOS, FLUJO, FORMALIZACIONES, NATURALEZAS, ODS, OBJETIVOS_PDD, paisPorIso, SECTORES, TIPOS_ACCION,
  TIPOS_INSTRUMENTO, type EstadoFlujo,
} from '../data/catalogos';
import type { Interaccion } from '../data/types';
import type { DefFaceta } from './facetas';
import { valorCopInteraccion } from './format';
import { anio } from './stats';

export const MULTI = 'MULTI';
const paisesIt = (i: Interaccion) => [...new Set(i.aliados.map((a) => aliadoPorId.get(a.aliadoId)?.pais ?? MULTI))];
const MONTOS = ['Menos de 100 millones', '100 a 500 millones', '500 a 2.000 millones', 'Más de 2.000 millones'];
function monto(i: Interaccion) {
  const v = valorCopInteraccion(i) / 1e6;
  if (!v) return null;
  return v < 100 ? MONTOS[0] : v < 500 ? MONTOS[1] : v < 2000 ? MONTOS[2] : MONTOS[3];
}

type D = DefFaceta<Interaccion>;
export const F: Record<string, D> = {
  flujo: { id: 'flujo', label: 'Estado del flujo', get: (i) => i.flujo, etiqueta: (v) => FLUJO[v as EstadoFlujo] ?? v, orden: Object.keys(FLUJO), abierta: true },
  anio: { id: 'anio', label: 'Año de registro', get: anio, orden: 'desc', abierta: true },
  cat: { id: 'cat', label: 'Categoría', get: (i) => i.tipoAccion, orden: [...TIPOS_ACCION], abierta: true },
  tipo: { id: 'tipo', label: 'Tipo de interacción', get: (i) => i.tipoColaboracion, limite: 8, buscable: true },
  sector: { id: 'sector', label: 'Sector distrital', get: (i) => entidadPorId.get(i.entidadId)?.sector, orden: [...SECTORES], limite: 6, buscable: false, abierta: true },
  entidad: { id: 'entidad', label: 'Entidad', get: (i) => [i.entidadId, ...i.entidadesSecundarias], etiqueta: (v) => entidadPorId.get(v)?.nombre ?? v, buscable: true, ayuda: 'Incluye a las entidades que participan como secundarias.' },
  region: { id: 'region', label: 'Región del aliado', get: (i) => paisesIt(i).map((p) => (p === MULTI ? 'Multilateral' : paisPorIso.get(p)?.region ?? '—')) },
  pais: { id: 'pais', label: 'País del aliado', get: paisesIt, etiqueta: (v) => (v === MULTI ? 'Organismo multilateral (sin país)' : paisPorIso.get(v)?.nombre ?? v), buscable: true, abierta: true },
  aliado: { id: 'aliado', label: 'Aliado', get: (i) => i.aliados.map((a) => a.aliadoId), etiqueta: (v) => aliadoPorId.get(v)?.nombre ?? v, buscable: true },
  nat: { id: 'nat', label: 'Naturaleza del aliado', get: (i) => i.aliados.map((a) => aliadoPorId.get(a.aliadoId)?.naturaleza ?? '—'), orden: [...NATURALEZAS] },
  naliados: { id: 'naliados', label: 'Número de aliados', get: (i) => (i.aliados.length >= 3 ? '3 o más' : i.aliados.length === 2 ? '2 aliados' : '1 aliado'), orden: ['1 aliado', '2 aliados', '3 o más'] },
  estado: { id: 'estado', label: 'Estado de ejecución', get: (i) => i.estado, orden: [...ESTADOS] },
  recursos: { id: 'recursos', label: 'Tipo de aporte', get: (i) => (valorCopInteraccion(i) > 0 ? 'Con aporte en dinero' : 'Solo aporte no monetario') },
  monto: { id: 'monto', label: 'Valor del aporte (COP)', get: monto, orden: MONTOS },
  instr: { id: 'instr', label: 'Instrumento', get: (i) => i.tipoInstrumento, orden: [...TIPOS_INSTRUMENTO] },
  formal: { id: 'formal', label: 'Formalización', get: (i) => i.formalizacion, orden: [...FORMALIZACIONES] },
  ods: { id: 'ods', label: 'ODS', get: (i) => i.ods, orden: [...ODS], buscable: true },
  pdd: { id: 'pdd', label: 'Objetivo del Plan de Desarrollo', get: (i) => i.objetivoPDD, orden: [...OBJETIVOS_PDD] },
  politica: { id: 'politica', label: 'Política pública', get: (i) => i.politica, buscable: true },
  cdri: { id: 'cdri', label: 'Acompañamiento de la Consejería', get: (i) => (i.acompanamientoCDRI ? 'Con acompañamiento' : 'Sin acompañamiento') },
  postula: { id: 'postula', label: 'Postulación o aplicación', get: (i) => (i.esAplicacion ? 'Es una postulación' : 'No es postulación') },
  conjunta: { id: 'conjunta', label: 'Trabajo entre entidades', get: (i) => (i.entidadesSecundarias.length ? 'Con otras entidades' : 'Una sola entidad') },
};

/** Listado completo (con sesión). */
export const FACETAS_LISTADO = ['flujo', 'anio', 'cat', 'tipo', 'sector', 'entidad', 'region', 'pais', 'aliado', 'nat', 'naliados', 'estado', 'recursos', 'monto', 'instr', 'formal', 'ods', 'pdd', 'politica', 'cdri', 'postula', 'conjunta'].map((k) => F[k]);
/** Dashboard: sin estado del flujo (las tarjetas ya lo muestran). */
export const FACETAS_DASHBOARD = ['anio', 'cat', 'tipo', 'sector', 'entidad', 'region', 'pais', 'aliado', 'nat', 'estado', 'recursos', 'monto', 'instr', 'ods', 'pdd', 'politica', 'cdri'].map((k) => F[k]);
