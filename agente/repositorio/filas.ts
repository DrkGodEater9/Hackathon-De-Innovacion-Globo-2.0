// Mapeo entre las filas de almacenamiento (Google Sheets) y los objetos de la aplicación.
// Es lógica pura, sin red: la usa hojas.ts.

import { programaPorCodigo } from '../../src/data/pdd.ts';
import type { Noticia } from '../../src/data/radar.ts';
import type { SubtipoHallazgo, TipoHallazgo } from '../../src/data/vigia.ts';
import type { Oferta } from '../../src/lib/oferta.ts';
import type { Hallazgo } from '../../src/lib/vigia.ts';

/** Columnas del Vigía en noticias y ofertas (migración 20261202000000_vigia.sql). Opcionales: las filas antiguas no las tienen. */
export interface ColumnasVigia {
  origen?: string; pdd_objetivo?: number | null; pdd_programas?: number[] | null; pdd_metas?: number[] | null; organizacion?: string | null;
  es_aliado?: boolean | null; relevancia?: number | null; justificacion?: string | null; evidencia?: string | null; estado_revision?: string;
  tipo_hallazgo?: string | null; subtipo_hallazgo?: string | null; clasificada_con_ia?: boolean;
}

export interface FilaOferta extends ColumnasVigia {
  id: string; nombre: string; descripcion: string; tipo: string; cierre: string | null; url: string;
  paises: string[]; oferentes: string[]; aliado_ids: string[]; relacion: string; financiacion: string;
  modalidad: string; publico: string[]; temas: string[]; nivel: string[]; elegibilidad: string;
}
export interface FilaNoticia extends ColumnasVigia {
  id: string; fecha: string; hora: string | null; titular: string; resumen: string; ambito: string; senal: string;
  paises: string[]; aliados: string[]; proyecto: string | null; lectura: string; imagen: string | null; imagen_alt: string | null;
  fuente_nombre: string; fuente_url: string; fuente_tipo: 'nota' | 'referencia'; url: string | null; simulada: boolean;
}

export const filaAOferta = (f: FilaOferta): Oferta => ({
  id: f.id, n: f.nombre, d: f.descripcion, t: f.tipo, f: f.cierre ?? '', u: f.url, origen: f.origen === 'vigia' ? 'vigia' : 'boletin',
  paises: f.paises ?? [], oferentes: f.oferentes ?? [], aliadoIds: f.aliado_ids ?? [], relacion: f.relacion, financiacion: f.financiacion,
  modalidad: f.modalidad, publico: f.publico ?? [], temas: f.temas ?? [], nivel: f.nivel ?? [], elegibilidad: f.elegibilidad,
  // Se recalculan con la fecha de referencia en las herramientas.
  dias: 0, estado: 'Abierta', cierre: '',
});
export const ofertaAFila = (o: Oferta): FilaOferta => ({
  id: o.id, nombre: o.n, descripcion: o.d, tipo: o.t, cierre: o.f, url: o.u, paises: o.paises, oferentes: o.oferentes, aliado_ids: o.aliadoIds,
  relacion: o.relacion, financiacion: o.financiacion, modalidad: o.modalidad, publico: o.publico, temas: o.temas, nivel: o.nivel, elegibilidad: o.elegibilidad,
});
export const filaANoticia = (f: FilaNoticia): Noticia => ({
  id: f.id, fecha: f.fecha, hora: f.hora ?? '', titular: f.titular, resumen: f.resumen, ambito: f.ambito as Noticia['ambito'], senal: f.senal as Noticia['senal'],
  paises: f.paises ?? [], aliados: f.aliados ?? [], proyecto: f.proyecto ?? undefined, lectura: f.lectura ?? '',
  imagen: f.imagen ?? '', imagenAlt: f.imagen_alt ?? '', fuente: { nombre: f.fuente_nombre, url: f.fuente_url, tipo: f.fuente_tipo },
  url: f.url ?? undefined, simulada: f.simulada,
  origen: f.origen === 'vigia' || f.origen === 'radar' ? f.origen : f.simulada ? 'simulada' : undefined,
  pdd: pddDeFila(f),
});

/** El plan de desarrollo guardado en la fila (solo programas que existen en la lista cerrada); undefined si la fila no lo trae. */
function pddDeFila(f: ColumnasVigia): Noticia['pdd'] {
  const programas = (f.pdd_programas ?? []).filter((p) => programaPorCodigo.has(p));
  if (!programas.length) return undefined;
  return { objetivo: f.pdd_objetivo || programaPorCodigo.get(programas[0])!.objetivo, programas, motivo: f.justificacion?.trim() || undefined };
}
export const noticiaAFila = (n: Noticia): FilaNoticia => ({
  id: n.id, fecha: n.fecha, hora: n.hora || null, titular: n.titular, resumen: n.resumen, ambito: n.ambito, senal: n.senal, paises: n.paises,
  aliados: n.aliados, proyecto: n.proyecto ?? null, lectura: n.lectura, imagen: n.imagen || null, imagen_alt: n.imagenAlt || null,
  fuente_nombre: n.fuente.nombre, fuente_url: n.fuente.url, fuente_tipo: n.fuente.tipo, url: n.url ?? null, simulada: n.simulada,
  ...(n.pdd ? { pdd_objetivo: n.pdd.objetivo, pdd_programas: n.pdd.programas, justificacion: n.pdd.motivo ?? null } : {}),
});

/** Si la fila la publicó el Vigía, usa su clasificación guardada; si no, la reclasifica por palabras. */
export function conClasificacion(base: Hallazgo, f: ColumnasVigia): Hallazgo {
  if (f.origen !== 'vigia' || f.relevancia == null) return base;
  const programas = (f.pdd_programas ?? []).filter((p) => programaPorCodigo.has(p));
  return {
    ...base, origen: 'vigia', tipo: (f.tipo_hallazgo as TipoHallazgo) ?? base.tipo, subtipo: (f.subtipo_hallazgo as SubtipoHallazgo) ?? base.subtipo,
    organizacion: f.organizacion ?? base.organizacion, esAliado: f.es_aliado ?? base.esAliado, relevancia: f.relevancia,
    justificacion: f.justificacion ?? base.justificacion, evidencia: f.evidencia ?? undefined, conIA: f.clasificada_con_ia ?? true,
    pdd: { objetivo: f.pdd_objetivo ?? base.pdd.objetivo, programas, metas: f.pdd_metas ?? [], proyecto: base.pdd.proyecto },
    sectores: [...new Set(programas.flatMap((p) => programaPorCodigo.get(p)?.sectores ?? []))],
  };
}
