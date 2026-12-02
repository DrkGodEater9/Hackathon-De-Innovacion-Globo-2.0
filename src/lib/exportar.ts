import { descarga } from './analitica/rastreador';
import { aliadoPorId, entidadPorId, FLUJO, nombrePais } from '../data/catalogos';
import type { Interaccion } from '../data/types';
import { aCop, valorCopInteraccion } from './format';

/** Columnas del reporte en el mismo orden que la matriz de cooperación de GLOBO 1.0. */
const COLUMNAS: [string, (i: Interaccion) => string | number][] = [
  ['id', (i) => i.id],
  ['fechaRegistro', (i) => i.fechaRegistro],
  ['acompanamientoCDRI', (i) => (i.acompanamientoCDRI ? 'SI' : 'NO')],
  ['nombreAliadoPrincipal', (i) => aliadoPorId.get(i.aliados[0]?.aliadoId)?.nombre ?? ''],
  ['nacionalidadAliadoPrincipal', (i) => nombrePais(aliadoPorId.get(i.aliados[0]?.aliadoId)?.pais ?? null)],
  ['naturalezaAliadoPrincipal', (i) => aliadoPorId.get(i.aliados[0]?.aliadoId)?.naturaleza ?? ''],
  ['otrosAliados', (i) => i.aliados.slice(1).map((a) => aliadoPorId.get(a.aliadoId)?.nombre).join('; ')],
  ['sectorPrincipal', (i) => entidadPorId.get(i.entidadId)?.sector ?? ''],
  ['entidadPrincipal', (i) => entidadPorId.get(i.entidadId)?.nombre ?? ''],
  ['otrasEntidades', (i) => i.entidadesSecundarias.map((e) => entidadPorId.get(e)?.nombre).join('; ')],
  ['tipoAccion', (i) => i.tipoAccion],
  ['tipoColaboracion', (i) => i.tipoColaboracion],
  ['nombreInteraccion', (i) => i.nombre],
  ['descripcionInteraccion', (i) => i.descripcion],
  ['esAplicacion', (i) => (i.esAplicacion ? 'SI' : 'NO')],
  ['tipoInstrumento', (i) => i.tipoInstrumento],
  ['valorAporteAliadoCop', (i) => Math.round(i.aliados.reduce((s, a) => s + aCop(a.valor, a.moneda), 0))],
  ['valorTotalCop', (i) => Math.round(valorCopInteraccion(i))],
  ['estado', (i) => i.estado],
  ['formalizacionLegal', (i) => i.formalizacion],
  ['fechaInicio', (i) => i.fechaInicio],
  ['fechaFinalizacion', (i) => i.fechaFin],
  ['objetivoPDD', (i) => i.objetivoPDD],
  ['programa', (i) => i.programa],
  ['politicaPublica', (i) => i.politica],
  ['ods', (i) => i.ods],
  ['avance', (i) => i.avance],
  ['estadoFlujo', (i) => FLUJO[i.flujo]],
];

const esc = (v: string | number) => {
  const s = String(v ?? '');
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * Exporta a CSV con separador «;» y BOM UTF-8, que Excel en español abre directamente
 * con tildes y columnas correctas.
 */
export function exportarExcel(items: Interaccion[], nombre: string) {
  descarga('reporte_excel', 'csv');
  const filas = [COLUMNAS.map((c) => c[0]).join(';'), ...items.map((i) => COLUMNAS.map(([, f]) => esc(f(i))).join(';'))];
  const blob = new Blob(['﻿' + filas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${nombre}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
