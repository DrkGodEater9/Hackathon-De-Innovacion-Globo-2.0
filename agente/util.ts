// Utilidades para interpretar lo que el modelo pasa a las herramientas (nombres de países, aliados, sectores…).
// Los modelos gratuitos a veces escriben "Japon", "EE.UU." o "movilidad": aquí se normaliza todo.

import { ALIADOS, ENTIDADES, PAISES, SECTORES, type Aliado, type Entidad } from '../src/data/catalogos.ts';
import { norm } from '../src/lib/format.ts';

export { norm };

/** Convierte el argumento en lista de textos (acepta texto suelto, lista o nada). */
export const lista = (v: unknown): string[] =>
  v == null || v === '' ? [] : (Array.isArray(v) ? v : String(v).split(/\s*[,;]\s*/)).map((x) => String(x).trim()).filter(Boolean);

export const texto = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : typeof v === 'number' ? String(v) : undefined);
export const entero = (v: unknown, def: number, min: number, max: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : def;
};
export const booleano = (v: unknown) => v === true || v === 'true' || v === 1;

/** Elige de una lista cerrada los valores que coinciden (sin tildes ni mayúsculas, coincidencia parcial). */
export function elegir(valores: unknown, opciones: readonly string[]): string[] {
  const out = new Set<string>();
  for (const v of lista(valores)) {
    const nv = norm(v);
    const exacta = opciones.find((o) => norm(o) === nv);
    if (exacta) out.add(exacta);
    else opciones.filter((o) => norm(o).includes(nv) || (nv.length > 3 && nv.includes(norm(o)))).forEach((o) => out.add(o));
  }
  return [...out];
}

const ALIAS_PAIS: [string, string][] = [
  ['eeuu', '840'], ['ee uu', '840'], ['ee.uu', '840'], ['usa', '840'], ['estados unidos', '840'], ['norteamerica', '840'],
  ['corea', '410'], ['corea del sur', '410'], ['inglaterra', '826'], ['uk', '826'], ['reino unido', '826'], ['gran bretana', '826'],
  ['holanda', '528'], ['emiratos', '784'], ['dubai', '784'], ['republica checa', '203'],
];

/** Nombres de país → códigos ISO numéricos del catálogo. "multilateral" → MULTI. */
export function resolverPaises(valores: unknown): string[] {
  const out = new Set<string>();
  for (const v of lista(valores)) {
    const nv = norm(v).replace(/\./g, '').trim();
    if (/^\d{3}$/.test(nv) && PAISES.some((p) => p.iso === nv)) { out.add(nv); continue; }
    if (/multilateral|organismo/.test(nv)) { out.add('MULTI'); continue; }
    const p = PAISES.find((x) => norm(x.nombre) === nv) ?? PAISES.find((x) => norm(x.nombre).includes(nv) || (nv.length > 4 && nv.includes(norm(x.nombre))));
    if (p) { out.add(p.iso); continue; }
    const a = ALIAS_PAIS.find(([alias]) => alias === nv || nv.includes(alias));
    if (a) out.add(a[1]);
  }
  return [...out];
}

/** Sigla o primera palabra en mayúsculas del aliado (BID, CAF, JICA…). */
const siglaAliado = (nombre: string) => {
  const p = nombre.split(' ')[0];
  return /^[A-ZÁÉÍÓÚ0-9-]{2,8}$/.test(p) ? p : null;
};

/** Busca aliados del catálogo por nombre o sigla. */
export function resolverAliados(valores: unknown): Aliado[] {
  const out = new Map<string, Aliado>();
  for (const v of lista(valores)) {
    const nv = norm(v);
    for (const a of ALIADOS) {
      const sigla = siglaAliado(a.nombre);
      if ((sigla && norm(sigla) === nv) || norm(a.nombre) === nv || (nv.length > 3 && norm(a.nombre).includes(nv))) out.set(a.id, a);
    }
  }
  return [...out.values()];
}

const ALIAS_SECTOR: [RegExp, string][] = [
  [/movilidad|transporte|metro|transmilenio/, 'Movilidad'], [/ambient|clima|aire\b|biodivers/, 'Ambiente'], [/salud/, 'Salud'],
  [/educaci|colegio/, 'Educación'], [/cultura|deporte|recreaci|arte/, 'Cultura, Recreación y Deporte'], [/habitat|vivienda/, 'Hábitat'],
  [/mujer|genero|cuidado/, 'Mujer'], [/seguridad|convivencia|justicia/, 'Seguridad, Convivencia y Justicia'], [/hacienda|finanzas/, 'Hacienda'],
  [/planeaci/, 'Planeación'], [/integracion social|pobreza|migra/, 'Integración Social'], [/desarrollo economico|economia|turismo|industria|empleo/, 'Desarrollo Económico, Industria y Turismo'],
  [/juridic/, 'Gestión Jurídica'], [/gestion publica/, 'Gestión Pública'], [/gobierno/, 'Gobierno'],
];
export function resolverSectores(valores: unknown): string[] {
  const out = new Set<string>(elegir(valores, SECTORES));
  for (const v of lista(valores)) {
    const nv = norm(v);
    const s = ALIAS_SECTOR.find(([re]) => re.test(nv));
    if (s) out.add(s[1]);
  }
  return [...out];
}

export function resolverEntidades(valores: unknown): Entidad[] {
  const out = new Map<string, Entidad>();
  for (const v of lista(valores)) {
    const nv = norm(v);
    for (const e of ENTIDADES) if (norm(e.sigla) === nv || norm(e.nombre) === nv || (nv.length > 4 && norm(e.nombre).includes(nv))) out.set(e.id, e);
  }
  return [...out.values()];
}

export const recortar = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);

/** Arma la parte ?a=1&a=2&b=3 de un enlace con filtros (mismos parámetros que usan las páginas). */
export function consulta(sel: Record<string, string[] | undefined>) {
  // Sin URLSearchParams: Google Apps Script no lo tiene. Los espacios van como «+», igual que antes.
  const codificar = (x: string) => encodeURIComponent(x).replace(/%20/g, '+');
  const partes: string[] = [];
  for (const [k, vs] of Object.entries(sel)) for (const v of vs ?? []) partes.push(`${codificar(k)}=${codificar(v)}`);
  return partes.length ? `?${partes.join('&')}` : '';
}

/** Puntaje simple de coincidencia de palabras clave (para búsquedas por texto libre). */
export function puntaje(textoBuscado: string, campo: string) {
  const palabras = norm(textoBuscado).split(/[^a-z0-9ñ]+/).filter((w) => w.length > 3);
  if (!palabras.length) return 1;
  const c = norm(campo);
  return palabras.filter((w) => c.includes(w)).length / palabras.length;
}
