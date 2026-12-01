import { aliadoPorId, entidadPorId, MULTILATERAL, nombrePais } from '../data/catalogos';
import type { Interaccion } from '../data/types';
import { countBy, valorCopInteraccion } from './format';

export const anio = (i: Interaccion) => i.fechaRegistro.slice(0, 4);
export const paisesDe = (i: Interaccion) => [...new Set(i.aliados.map((a) => aliadoPorId.get(a.aliadoId)?.pais ?? null))];
export const tieneInstrumento = (i: Interaccion) => i.tipoInstrumento !== 'Sin tipo de instrumento';

export function resumen(items: Interaccion[]) {
  const aliados = new Set<string>();
  const paises = new Set<string>();
  const entidades = new Set<string>();
  let recursos = 0;
  let instrumentos = 0;
  for (const i of items) {
    i.aliados.forEach((a) => aliados.add(a.aliadoId));
    paisesDe(i).forEach((p) => p && paises.add(p));
    entidades.add(i.entidadId);
    i.entidadesSecundarias.forEach((e) => entidades.add(e));
    recursos += valorCopInteraccion(i);
    if (tieneInstrumento(i)) instrumentos++;
  }
  return { total: items.length, aliados: aliados.size, paises: paises.size, entidades: entidades.size, recursos, instrumentos };
}

export function porPais(items: Interaccion[]) {
  const m = new Map<string, number>();
  for (const i of items) for (const p of paisesDe(i)) if (p) m.set(p, (m.get(p) ?? 0) + 1);
  return m;
}

export const porAnio = (items: Interaccion[]) => countBy(items, anio).sort((a, b) => a[0].localeCompare(b[0]));
export const porTipoAccion = (items: Interaccion[]) => countBy(items, (i) => i.tipoAccion);
export const porColaboracion = (items: Interaccion[]) => countBy(items, (i) => i.tipoColaboracion);
export const porODS = (items: Interaccion[]) => countBy(items, (i) => i.ods);
export const porSector = (items: Interaccion[]) => countBy(items, (i) => entidadPorId.get(i.entidadId)?.sector ?? '—');
export const porEntidad = (items: Interaccion[]) => countBy(items, (i) => entidadPorId.get(i.entidadId)?.nombre ?? '—');
export const porNaturaleza = (items: Interaccion[]) => countBy(items, (i) => i.aliados.map((a) => aliadoPorId.get(a.aliadoId)?.naturaleza ?? '—'));
export const porAliado = (items: Interaccion[]) => countBy(items, (i) => i.aliados.map((a) => aliadoPorId.get(a.aliadoId)?.nombre ?? '—'));
export const porPaisNombre = (items: Interaccion[]) =>
  countBy(items, (i) => paisesDe(i).map((p) => (p ? nombrePais(p) : MULTILATERAL)));
