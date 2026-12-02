// Filtros por facetas (estilo tienda en línea): cada faceta muestra cuántos resultados quedarían
// al marcar cada opción, teniendo en cuenta los demás filtros activos.

import { useCallback, useMemo } from 'react';
import { filtro as registrarFiltro } from './analitica/rastreador';
import { useSearchParams } from 'react-router-dom';

export interface DefFaceta<T> {
  id: string;
  label: string;
  /** Valor(es) del elemento para esta faceta. */
  get: (t: T) => string | string[] | null | undefined;
  /** Texto visible de cada valor (por defecto, el valor). */
  etiqueta?: (v: string) => string;
  /** Orden de las opciones: por cantidad (defecto), alfabético, descendente o una lista fija. */
  orden?: 'cantidad' | 'alfa' | 'desc' | string[];
  /** Opciones visibles antes de «Ver todas». */
  limite?: number;
  /** Abierta al cargar. */
  abierta?: boolean;
  /** Muestra un buscador dentro de la faceta. */
  buscable?: boolean;
  /** Solo se muestra si esta otra faceta tiene algo seleccionado (p. ej. tipo según categoría). */
  dependeDe?: string;
  ayuda?: string;
}

export interface OpcionFaceta { valor: string; label: string; n: number; sel: boolean }
export interface Faceta { id: string; label: string; opciones: OpcionFaceta[]; limite: number; abierta: boolean; buscable: boolean; ayuda?: string; seleccionados: number }

export type Seleccion = Record<string, string[]>;

const comoLista = (v: string | string[] | null | undefined) => (v == null || v === '' ? [] : Array.isArray(v) ? v : [v]);

export function facetar<T>(items: T[], defs: DefFaceta<T>[], sel: Seleccion, extra: (t: T) => boolean = () => true) {
  const base = items.filter(extra);
  const valores = base.map((t) => defs.map((d) => comoLista(d.get(t))));
  const activos = defs.map((d) => sel[d.id] ?? []);
  const cumple = (i: number, f: number) => activos[f].length === 0 || valores[i][f].some((v) => activos[f].includes(v));

  const resultado: T[] = [];
  const conteos = defs.map(() => new Map<string, number>());
  for (let i = 0; i < base.length; i++) {
    let fallas = 0;
    let unica = -1;
    for (let f = 0; f < defs.length; f++) {
      if (!cumple(i, f)) { fallas++; unica = f; if (fallas > 1) break; }
    }
    if (fallas === 0) resultado.push(base[i]);
    // Cuenta para cada faceta como si esa faceta no estuviera filtrada
    for (let f = 0; f < defs.length; f++) {
      if (fallas === 0 || (fallas === 1 && unica === f)) {
        for (const v of new Set(valores[i][f])) conteos[f].set(v, (conteos[f].get(v) ?? 0) + 1);
      }
    }
  }

  const facetas: Faceta[] = defs
    .filter((d) => !d.dependeDe || (sel[d.dependeDe]?.length ?? 0) > 0)
    .map((d) => {
      const f = defs.indexOf(d);
      const s = activos[f];
      const mapa = conteos[f];
      for (const v of s) if (!mapa.has(v)) mapa.set(v, 0);
      let ops = [...mapa.entries()].map(([valor, n]) => ({ valor, n, label: d.etiqueta ? d.etiqueta(valor) : valor, sel: s.includes(valor) }));
      const o = d.orden ?? 'cantidad';
      if (Array.isArray(o)) ops.sort((a, b) => (o.indexOf(a.valor) + 1 || 999) - (o.indexOf(b.valor) + 1 || 999));
      else if (o === 'alfa') ops.sort((a, b) => a.label.localeCompare(b.label, 'es'));
      else if (o === 'desc') ops.sort((a, b) => b.valor.localeCompare(a.valor));
      else ops.sort((a, b) => b.n - a.n || a.label.localeCompare(b.label, 'es'));
      ops = ops.filter((x) => x.n > 0 || x.sel);
      return { id: d.id, label: d.label, opciones: ops, limite: d.limite ?? 6, abierta: d.abierta ?? false, buscable: d.buscable ?? ops.length > 10, ayuda: d.ayuda, seleccionados: s.length };
    });
  return { resultado, facetas };
}

/** Selección de filtros guardada en la URL (?pais=076&pais=724&sector=Movilidad…). */
export function useFiltrosURL(ids: string[], textoId = 'q') {
  const [sp, setSp] = useSearchParams();
  const clave = ids.join('|');
  const sel = useMemo(() => Object.fromEntries(ids.map((id) => [id, sp.getAll(id)])) as Seleccion, [sp, clave]); // eslint-disable-line react-hooks/exhaustive-deps
  const texto = sp.get(textoId) ?? '';

  const actualizar = useCallback((fn: (n: URLSearchParams) => void) => {
    setSp((prev) => { const n = new URLSearchParams(prev); fn(n); return n; }, { replace: true });
  }, [setSp]);

  const alternar = useCallback((id: string, valor: string) => { registrarFiltro(id); actualizar((n) => {
    const vals = n.getAll(id);
    n.delete(id);
    (vals.includes(valor) ? vals.filter((v) => v !== valor) : [...vals, valor]).forEach((v) => n.append(id, v));
  }); }, [actualizar]);
  const quitarFaceta = useCallback((id: string) => actualizar((n) => n.delete(id)), [actualizar]);
  /** Reemplaza los valores de una faceta (en una sola actualización de la URL). */
  const fijar = useCallback((id: string, valores: string[]) => actualizar((n) => { n.delete(id); valores.forEach((v) => n.append(id, v)); }), [actualizar]);
  const setTexto = useCallback((v: string) => actualizar((n) => (v ? n.set(textoId, v) : n.delete(textoId))), [actualizar, textoId]);
  const limpiar = useCallback(() => actualizar((n) => { ids.forEach((id) => n.delete(id)); n.delete(textoId); }), [actualizar, clave, textoId]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Reemplaza toda la selección (y borra la búsqueda). */
  const reemplazar = useCallback((nuevo: Seleccion) => actualizar((n) => { ids.forEach((id) => n.delete(id)); n.delete(textoId); Object.entries(nuevo).forEach(([id, vs]) => vs.forEach((v) => n.append(id, v))); }), [actualizar, clave, textoId]); // eslint-disable-line react-hooks/exhaustive-deps

  const activos = ids.reduce((s, id) => s + sel[id].length, 0) + (texto ? 1 : 0);
  return { sel, texto, alternar, quitarFaceta, fijar, reemplazar, setTexto, limpiar, activos };
}
