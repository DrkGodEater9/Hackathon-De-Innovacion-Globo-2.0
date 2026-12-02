// Regiones del aliado y sus sinónimos comunes, para que el asistente (por reglas y con IA) entienda «Asia», «Latinoamérica», etc.
// Los valores son los mismos de la faceta «Región del aliado» (catálogo de países + «Multilateral» para organismos sin país).

import { norm } from './format';

export const REGION_MULTILATERAL = 'Multilateral';
export const REGIONES = ['América del Norte', 'América Latina y el Caribe', 'Asia y Pacífico', 'Europa', 'Medio Oriente y África', REGION_MULTILATERAL] as const;
export type Region = (typeof REGIONES)[number];

/** Sinónimos sobre texto ya normalizado (sin tildes, en minúsculas). */
const SINONIMOS: [RegExp, Region][] = [
  [/\b(asia|asiatic[oa]s?|pacifico|oceania|sudeste asiatico)\b/, 'Asia y Pacífico'],
  // «iberoamérica» queda fuera a propósito: es parte del nombre de aliados como la UCCI.
  [/\b(latinoamerica|latinoamerican[oa]s?|america latina|latam|caribe|caribenos?|sudamerica|suramerica|centroamerica)\b/, 'América Latina y el Caribe'],
  [/\b(europa|europe[oa]s?)\b/, 'Europa'],
  [/\b(norteamerica|norteamerican[oa]s?|america del norte)\b/, 'América del Norte'],
  [/\b(medio oriente|oriente medio|africa|african[oa]s?)\b/, 'Medio Oriente y África'],
];

export interface RegionDetectada { region: Region; texto: string }

/** Regiones mencionadas en una frase (texto normalizado). «Unión Europea» es un organismo, no la región, y se ignora. */
export function regionesEnTexto(q: string): RegionDetectada[] {
  const limpio = q.replace(/union europea/g, ' ');
  const out: RegionDetectada[] = [];
  for (const [re, region] of SINONIMOS) {
    const m = limpio.match(re);
    if (m && !out.some((x) => x.region === region)) out.push({ region, texto: m[0] });
  }
  return out;
}

/** Valores que manda la IA (nombre de la región o un sinónimo) → nombres de región del catálogo. */
export function resolverRegiones(valores: unknown): Region[] {
  const lista = Array.isArray(valores) ? valores : valores == null ? [] : [valores];
  const out = new Set<Region>();
  for (const v of lista) {
    const n = norm(String(v)).trim();
    if (!n) continue;
    const exacta = REGIONES.find((r) => norm(r) === n);
    if (exacta) { out.add(exacta); continue; }
    if (/^multilateral(es)?$|^organismos? multilaterales?$/.test(n)) { out.add(REGION_MULTILATERAL); continue; }
    for (const r of regionesEnTexto(n)) out.add(r.region);
  }
  return [...out];
}
