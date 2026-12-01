import { MONEDAS } from '../data/catalogos';
import type { Interaccion } from '../data/types';

// Intl puede faltar en Google Apps Script: sin él se usa un formato simple con punto de miles.
const nf: { format(n: number): string } = typeof Intl !== 'undefined'
  ? new Intl.NumberFormat('es-CO')
  : { format: (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') };
export const num = (n: number) => nf.format(n);

export function cop(n: number, compact = false) {
  if (compact) {
    // Convención de los informes distritales: cifras en millones de pesos ($ M)
    if (n >= 1e6) return `$${nf.format(Math.round(n / 1e6))} M`;
  }
  return '$' + nf.format(Math.round(n));
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export function fecha(s: string) {
  if (!s) return '—';
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return `${d} ${MESES[m - 1]} ${y}`;
}
export function fechaHora(s: string) {
  const t = s.slice(11, 16);
  return `${fecha(s)}${t ? ' · ' + t : ''}`;
}

const tasa = new Map<string, number>(MONEDAS.map((m) => [m.codigo, m.tasa]));
export const aCop = (valor: number, moneda: string) => valor * (tasa.get(moneda) ?? 1);
export const valorCopInteraccion = (i: Interaccion) => i.aliados.reduce((s, a) => s + aCop(a.valor, a.moneda), 0);

export const hoyISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Normaliza texto para búsquedas sin tildes ni mayúsculas. */
export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export function countBy<T>(items: T[], key: (t: T) => string | string[]) {
  const m = new Map<string, number>();
  for (const it of items) {
    const k = key(it);
    for (const kk of Array.isArray(k) ? k : [k]) m.set(kk, (m.get(kk) ?? 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}
