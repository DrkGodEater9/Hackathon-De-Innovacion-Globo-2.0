// Tendencias y patrones (vista interna del administrador). Análisis DESCRIPTIVO de las interacciones aprobadas: cuenta,
// compara y cruza lo que ya está registrado. No predice ni afirma causas. Lógica pura, sin React: se prueba con Vitest.
//
// Una interacción puede tener aliados de varios países y regiones: cuenta una vez en cada país o región distintos que toque.
// Las que están en proceso (diligenciamiento o revisión) no entran en los cálculos: se cuentan aparte.

import { aliadoPorId, entidadPorId, paisPorIso, PROGRAMAS_PDD } from '../data/catalogos';
import type { Interaccion } from '../data/types';
import { CLAVES_GLOBO } from './clavesGlobo';
import { norm, num } from './format';
import { OFERTAS, TEMAS_RE, type Oferta } from './oferta';

export const SIN_INSTRUMENTO = 'Sin tipo de instrumento';
export const MULTILATERAL = 'Multilateral';
export const MIN_DATOS = 3;
const ND = 'No hay datos suficientes ';

// ---------- Utilidades de conteo ----------

export const anioDe = (i: Interaccion) => Number(i.fechaRegistro.slice(0, 4));
export const temaDe = (i: Interaccion) => i.objetivoPDD;
export const paisesDe = (i: Interaccion): string[] => [...new Set(i.aliados.flatMap((a) => { const p = aliadoPorId.get(a.aliadoId)?.pais; return p ? [paisPorIso.get(p)?.nombre ?? p] : []; }))];
export const regionesDe = (i: Interaccion): string[] => [...new Set(i.aliados.map((a) => { const p = aliadoPorId.get(a.aliadoId)?.pais; return p ? paisPorIso.get(p)?.region ?? '—' : MULTILATERAL; }))];
export const esInstrumento = (i: Interaccion) => i.tipoInstrumento !== SIN_INSTRUMENTO;
export const estaFirmado = (i: Interaccion) => i.formalizacion === 'Con formalización';

export function contar<T>(items: T[], clave: (t: T) => string | string[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const it of items) { const k = clave(it); for (const kk of Array.isArray(k) ? k : [k]) m.set(kk, (m.get(kk) ?? 0) + 1); }
  return m;
}
export const ordenar = (m: Map<string, number>): [string, number][] => [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));

// ---------- Variación y etiqueta ----------

export type Etiqueta = 'Sube' | 'Baja' | 'Estable';
export const signo = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n);
/** Variación porcentual redondeada, o null si no hay base (antes = 0). */
export const variacion = (antes: number, despues: number): number | null => (antes > 0 ? Math.round(((despues - antes) / antes) * 100) : null);
export const pctTexto = (antes: number, despues: number) => { const v = variacion(antes, despues); return v === null ? null : `${signo(v)}%`; };
/** «Estable» si el cambio es menor al 10 %; si no, «Sube» o «Baja». */
export function etiquetaDe(antes: number, despues: number): Etiqueta {
  if (antes === despues) return 'Estable';
  const p = antes > 0 ? (Math.abs(despues - antes) / antes) * 100 : 100;
  if (p < 10) return 'Estable';
  return despues > antes ? 'Sube' : 'Baja';
}

export interface Cambio { clave: string; antes: number; despues: number; delta: number; pct: string | null; etiqueta: Etiqueta }

export function cambios(aprobadas: Interaccion[], clave: (i: Interaccion) => string | string[], y1: number, y2: number): Cambio[] {
  const a = contar(aprobadas.filter((i) => anioDe(i) === y1), clave);
  const b = contar(aprobadas.filter((i) => anioDe(i) === y2), clave);
  return [...new Set([...a.keys(), ...b.keys()])].map((k) => {
    const antes = a.get(k) ?? 0, despues = b.get(k) ?? 0;
    return { clave: k, antes, despues, delta: despues - antes, pct: pctTexto(antes, despues), etiqueta: etiquetaDe(antes, despues) };
  });
}
export const quienSube = (c: Cambio[], n = 5) => c.filter((x) => x.delta > 0).sort((a, b) => b.delta - a.delta || b.despues - a.despues || a.clave.localeCompare(b.clave, 'es')).slice(0, n);
export const quienBaja = (c: Cambio[], n = 5) => c.filter((x) => x.delta < 0).sort((a, b) => a.delta - b.delta || b.antes - a.antes || a.clave.localeCompare(b.clave, 'es')).slice(0, n);

// ---------- Resultado ----------

export interface FilaAnio { anio: number; total: number; variacion: string | null; etiqueta: Etiqueta | null }
export interface FilaMatriz { tema: string; celdas: Record<string, number>; total: number }
export interface Aliado { id: string; nombre: string; n: number; entidades: string[]; anios: number[] }
export interface Brecha { programa: string; objetivo: string }
export interface InstrumentoSinFirmar { id: string; nombre: string; entidad: string; paises: string; anio: number; formalizacion: string; dias: number; antiguedad: string }
export interface Coincidencia { oferta: Oferta; puntaje: number; razon: string }

export interface Resultado {
  aprobadas: Interaccion[];
  enProceso: { total: number; porEstado: Record<string, number> };
  anios: number[];
  y1: number | null;
  y2: number | null;
  porAnio: FilaAnio[];
  temas: Cambio[];
  paises: Cambio[];
  regiones: string[];
  matriz: FilaMatriz[];
  pares: { tema: string; pais: string; n: number }[];
  tiposPorTema: { tema: string; primero: string; segundo: string }[];
  aliados: Aliado[];
  entidades: [string, number][];
  puentes: Aliado[];
  /** Año más reciente del periodo analizado (el que cambia con el filtro de año). */
  anioReciente: number | null;
  /** Año que miran las brechas: el más reciente de TODOS los años, sin el filtro de año. */
  anioBrechas: number | null;
  paisesConAliados: number;
  programasSinActividad: Brecha[];
  paisesSinInstrumento: { pais: string; n: number; situacion: string }[];
  instrumentosSinFirmar: InstrumentoSinFirmar[];
  totalInstrumentosSinFirmar: number;
  oportunidades: Coincidencia[];
  hallazgos: string[];
}

const nombreEntidad = (i: Interaccion) => entidadPorId.get(i.entidadId)?.nombre ?? i.entidadId;
const PROGRAMAS = Object.entries(PROGRAMAS_PDD).flatMap(([objetivo, ps]) => ps.map((programa) => ({ programa, objetivo })));

export function antiguedadTexto(dias: number): string {
  if (dias < 31) return 'Menos de 1 mes';
  const m = Math.round(dias / 30.4375); // meses promedio: 365,25 / 12
  if (m < 12) return `${m} ${m === 1 ? 'mes' : 'meses'}`;
  const a = Math.floor(m / 12), r = m % 12;
  return `${a} ${a === 1 ? 'año' : 'años'}${r ? ` y ${r} ${r === 1 ? 'mes' : 'meses'}` : ''}`;
}
const diasEntre = (desde: string, hasta: string) => Math.max(0, Math.round((new Date(hasta).getTime() - new Date(desde).getTime()) / 864e5));

export function aliadosRecurrentes(aprobadas: Interaccion[]): Aliado[] {
  const m = new Map<string, { n: number; ents: Set<string>; ys: Set<number> }>();
  for (const i of aprobadas) for (const id of new Set(i.aliados.map((a) => a.aliadoId))) {
    const o = m.get(id) ?? { n: 0, ents: new Set(), ys: new Set() };
    o.n++; o.ents.add(nombreEntidad(i)); o.ys.add(anioDe(i)); m.set(id, o);
  }
  return [...m.entries()].map(([id, o]) => ({ id, nombre: aliadoPorId.get(id)?.nombre ?? id, n: o.n, entidades: [...o.ents].sort((a, b) => a.localeCompare(b, 'es')), anios: [...o.ys].sort() }))
    .sort((a, b) => b.n - a.n || b.entidades.length - a.entidades.length || a.nombre.localeCompare(b.nombre, 'es'));
}

/**
 * Oferta abierta cruzada con lo que GLOBO ya tiene. Descriptivo, no es una recomendación.
 * El puntaje pesa lo que distingue a cada oferta: el aliado oferente (hasta 50), los países (12 por país, máximo 2) y, muy por
 * debajo, el tema (máximo 5, y casi siempre el tema específico antes que «Gobierno y democracia», que es muy general).
 */
const TEMA_GENERAL = 'Gobierno y democracia';
export const PESOS = { aliado: 40, aliadoExtraMax: 10, pais: 12, paisesMax: 2, temaMax: 5 };

export function coincidencias(aprobadas: Interaccion[], ofertas: Oferta[] = OFERTAS, max = 3): Coincidencia[] {
  const conTema = (tema: string) => { const ks = CLAVES_GLOBO[tema] ?? []; return aprobadas.filter((i) => ks.some((k) => norm(i.nombre).includes(norm(k)))).length; };
  const cache = new Map<string, number>();
  const nTema = (t: string) => { if (!cache.has(t)) cache.set(t, conTema(t)); return cache.get(t)!; };
  const plural = (n: number, uno: string, varios: string) => `${num(n)} ${n === 1 ? uno : varios}`;
  const res: Coincidencia[] = [];
  for (const o of ofertas) {
    if (o.estado === 'Cerrada') continue;
    const porAliado = aprobadas.filter((i) => i.aliados.some((a) => o.aliadoIds.includes(a.aliadoId))).length;
    const porPais = o.paises.map((iso) => ({ iso, nombre: paisPorIso.get(iso)?.nombre ?? iso, n: aprobadas.filter((i) => i.aliados.some((a) => aliadoPorId.get(a.aliadoId)?.pais === iso)).length })).filter((x) => x.n > 0);
    const candidatos = o.temas.filter((t) => t !== TEMA_GENERAL);
    const lista = candidatos.length ? candidatos : o.temas;
    const enTitulo = lista.find((t) => TEMAS_RE.find(([n]) => n === t)?.[1].test(o.n));
    const tema = enTitulo ?? lista[0];
    const temaMejor = tema ? { t: tema, n: nTema(tema) } : undefined;
    const ptsAliado = porAliado ? PESOS.aliado + Math.min(porAliado, PESOS.aliadoExtraMax) : 0;
    const ptsPais = Math.min(porPais.length, PESOS.paisesMax) * PESOS.pais;
    const ptsTema = temaMejor && temaMejor.n > 0 ? Math.min(PESOS.temaMax, 1 + Math.floor(Math.log10(temaMejor.n))) : 0;
    const puntaje = ptsAliado + ptsPais + ptsTema;
    if (puntaje <= 0) continue;
    const partes = [
      porAliado ? `el oferente (${o.oferentes[0] ?? 'aliado'}) ya tiene ${plural(porAliado, 'interacción aprobada', 'interacciones aprobadas')} con Bogotá` : '',
      porPais.length ? `hay interacciones con aliados de ${porPais.slice(0, 2).map((x) => `${x.nombre} (${num(x.n)})`).join(' y ')}` : '',
      temaMejor && ptsTema ? `es del tema «${temaMejor.t}», en el que GLOBO tiene ${plural(temaMejor.n, 'interacción', 'interacciones')}` : '',
    ].filter(Boolean);
    res.push({ oferta: o, puntaje, razon: `${partes[0][0].toUpperCase()}${partes[0].slice(1)}${partes.length > 1 ? '; ' + partes.slice(1).join('; ') : ''}.` });
  }
  res.sort((a, b) => b.puntaje - a.puntaje || a.oferta.cierre.localeCompare(b.oferta.cierre) || a.oferta.id.localeCompare(b.oferta.id));
  // Una sola oferta por oferente: si no, dos ofertas del mismo aliado salen con la misma razón y los mismos números.
  const vistos = new Set<string>();
  const unicas = res.filter((c) => { const k = c.oferta.oferentes[0] ?? c.oferta.id; if (vistos.has(k)) return false; vistos.add(k); return true; });
  return [...unicas, ...res.filter((c) => !unicas.includes(c))].slice(0, max);
}

/** Frases con reglas fijas a partir de los números. Con menos de MIN_DATOS registros no se concluye nada. */
export function hallazgos(r: Pick<Resultado, 'aprobadas' | 'y1' | 'y2' | 'porAnio' | 'temas' | 'aliados' | 'paisesSinInstrumento' | 'totalInstrumentosSinFirmar' | 'paisesConAliados'>): string[] {
  const L: string[] = [];
  const total = (y: number) => r.porAnio.find((x) => x.anio === y)?.total ?? 0;
  if (!r.y1 || !r.y2) L.push(ND + 'para comparar años: elige un periodo con al menos dos años consecutivos.');
  else if (total(r.y1) < MIN_DATOS) L.push(`${ND}para comparar ${r.y1} con ${r.y2} (menos de ${MIN_DATOS} interacciones aprobadas en ${r.y1}).`);
  else L.push(`Las interacciones aprobadas pasaron de ${num(total(r.y1))} en ${r.y1} a ${num(total(r.y2))} en ${r.y2} (${pctTexto(total(r.y1), total(r.y2))}).`);

  if (r.y1 && r.y2) {
    const cand = r.temas.filter((t) => t.antes + t.despues >= MIN_DATOS);
    const up = quienSube(cand, 1)[0], dn = quienBaja(cand, 1)[0];
    const frase = (c: Cambio) => `El objetivo «${c.clave}» pasó de ${num(c.antes)} a ${num(c.despues)} interacciones entre ${r.y1} y ${r.y2}${c.pct ? ` (${c.pct})` : ` (sin registros en ${r.y1})`}.`;
    L.push(up ? frase(up) : cand.length ? `Ningún objetivo con datos suficientes subió entre ${r.y1} y ${r.y2}.` : `${ND}para señalar un objetivo que suba (se necesitan al menos ${MIN_DATOS} interacciones entre ambos años).`);
    L.push(dn ? frase(dn) : cand.length ? `Ningún objetivo con datos suficientes bajó entre ${r.y1} y ${r.y2}.` : `${ND}para señalar un objetivo que baje (se necesitan al menos ${MIN_DATOS} interacciones entre ambos años).`);
  }

  let mejor: { t: string; n: number; reg: string; c: number; sh: number } | null = null;
  for (const t of new Set(r.aprobadas.map(temaDe))) {
    const rs = r.aprobadas.filter((i) => temaDe(i) === t);
    if (rs.length < MIN_DATOS) continue;
    const [reg, c] = ordenar(contar(rs, regionesDe))[0], sh = c / rs.length;
    if (!mejor || sh > mejor.sh || (sh === mejor.sh && rs.length > mejor.n)) mejor = { t, n: rs.length, reg, c, sh };
  }
  L.push(mejor ? `${num(mejor.c)} de ${num(mejor.n)} interacciones del objetivo «${mejor.t}» tienen aliados de ${mejor.reg}.` : `${ND}para describir concentración regional (ningún objetivo tiene ${MIN_DATOS} interacciones aprobadas con estos filtros).`);

  const al = r.aliados[0];
  L.push(al && al.n >= MIN_DATOS ? `«${al.nombre}» es el aliado más recurrente: ${num(al.n)} interacciones con ${num(al.entidades.length)} ${al.entidades.length === 1 ? 'entidad distinta' : 'entidades distintas'} (${al.anios[0]}${al.anios.length > 1 ? '–' + al.anios[al.anios.length - 1] : ''}).` : `${ND}para señalar aliados recurrentes (ninguno aparece en ${MIN_DATOS} interacciones).`);

  // Las brechas no dependen del filtro de año: sus países y sus instrumentos vienen del conjunto sin ese filtro.
  const nPaises = r.paisesConAliados;
  L.push(nPaises < MIN_DATOS ? `${ND}sobre brechas de instrumentos (menos de ${MIN_DATOS} países con interacciones aprobadas).` : `${num(r.paisesSinInstrumento.length)} de ${num(nPaises)} países con interacciones aprobadas no tienen un instrumento firmado; ${num(r.totalInstrumentosSinFirmar)} ${r.totalInstrumentosSinFirmar === 1 ? 'instrumento figura' : 'instrumentos figuran'} sin firma.`);
  return L;
}

/**
 * `items` son las interacciones con TODOS los filtros. `itemsBrechas` son las mismas pero sin el filtro de año: la sección de brechas
 * (programas sin actividad, países sin instrumento firmado, instrumentos sin firmar) siempre mira el año más reciente y todos los
 * instrumentos. Si no se pasa, usa `items`.
 */
export function calcular(items: Interaccion[], hoy: string, ofertas: Oferta[] = OFERTAS, itemsBrechas: Interaccion[] = items): Resultado {
  const aprobadas = items.filter((i) => i.flujo === 'APROBADA');
  const proceso = items.filter((i) => i.flujo !== 'APROBADA');
  const anios = [...new Set(aprobadas.map(anioDe))].sort();
  const y2 = anios.length ? anios[anios.length - 1] : null;
  const y1 = y2 !== null && anios.includes(y2 - 1) ? y2 - 1 : null;

  const porAnio: FilaAnio[] = anios.map((anio, k) => {
    const total = aprobadas.filter((i) => anioDe(i) === anio).length;
    const prev = k ? aprobadas.filter((i) => anioDe(i) === anios[k - 1]).length : null;
    return { anio, total, variacion: prev === null ? null : pctTexto(prev, total) ?? 'nuevo', etiqueta: prev === null ? null : etiquetaDe(prev, total) };
  });

  const temasPresentes = [...new Set(aprobadas.map(temaDe))];
  const regiones = [...new Set(aprobadas.flatMap(regionesDe))].sort((a, b) => a === MULTILATERAL ? 1 : b === MULTILATERAL ? -1 : a.localeCompare(b, 'es'));
  const matriz: FilaMatriz[] = temasPresentes.map((tema) => {
    const rs = aprobadas.filter((i) => temaDe(i) === tema);
    const c = contar(rs, regionesDe);
    return { tema, celdas: Object.fromEntries(regiones.map((g) => [g, c.get(g) ?? 0])), total: rs.length };
  }).sort((a, b) => b.total - a.total || a.tema.localeCompare(b.tema, 'es'));

  const pares = ordenar(contar(aprobadas.flatMap((i) => paisesDe(i).map((p) => ({ i, p }))), ({ i, p }) => `${temaDe(i)}||${p}`)).slice(0, 8)
    .map(([k, n]) => { const [tema, pais] = k.split('||'); return { tema, pais, n }; });
  const tiposPorTema = matriz.map((f) => {
    const t = ordenar(contar(aprobadas.filter((i) => temaDe(i) === f.tema), (i) => i.tipoColaboracion));
    const fmt = (x?: [string, number]) => (x ? `${x[0]} (${x[1]})` : '—');
    return { tema: f.tema, primero: fmt(t[0]), segundo: fmt(t[1]) };
  });

  const aliados = aliadosRecurrentes(aprobadas);
  const puentes = aliados.filter((a) => a.entidades.length >= 2).sort((a, b) => b.entidades.length - a.entidades.length || b.n - a.n || a.nombre.localeCompare(b.nombre, 'es'));

  // Brechas: miran el año más reciente de TODOS los años y todos los instrumentos (sin el filtro de año; sí aplican los demás).
  const aprobadasB = itemsBrechas.filter((i) => i.flujo === 'APROBADA');
  const aniosB = [...new Set(aprobadasB.map(anioDe))].sort();
  const anioBrechas = aniosB.length ? aniosB[aniosB.length - 1] : null;
  const conActividad = new Set(aprobadasB.filter((i) => anioDe(i) === anioBrechas).map((i) => i.programa));
  const objetivosVisibles = new Set(itemsBrechas.map(temaDe));
  const programasSinActividad = PROGRAMAS.filter((p) => objetivosVisibles.has(p.objetivo) && !conActividad.has(p.programa));
  const instrumentos = aprobadasB.filter(esInstrumento);
  const paisesConFirmado = new Set(instrumentos.filter(estaFirmado).flatMap(paisesDe));
  const cuentaPais = contar(aprobadasB, paisesDe);
  const paisesConSinFirmar = new Set(instrumentos.filter((i) => !estaFirmado(i)).flatMap(paisesDe));
  const paisesSinInstrumento = ordenar(cuentaPais).filter(([p]) => !paisesConFirmado.has(p))
    .map(([pais, n]) => ({ pais, n, situacion: paisesConSinFirmar.has(pais) ? 'Hay instrumento sin firmar' : 'No hay instrumento registrado' }));
  const sinFirmar = instrumentos.filter((i) => !estaFirmado(i) && i.formalizacion !== 'No es necesaria').sort((a, b) => a.fechaRegistro.localeCompare(b.fechaRegistro) || a.id.localeCompare(b.id));
  const instrumentosSinFirmar = sinFirmar.slice(0, 10).map((i) => {
    const dias = diasEntre(i.fechaRegistro, hoy);
    return { id: i.id, nombre: i.nombre, entidad: nombreEntidad(i), paises: paisesDe(i).join(', ') || MULTILATERAL, anio: anioDe(i), formalizacion: i.formalizacion, dias, antiguedad: antiguedadTexto(dias) };
  });
  const paisesConAliados = cuentaPais.size;

  const base = { aprobadas, y1, y2, porAnio, temas: y1 && y2 ? cambios(aprobadas, (i) => temaDe(i), y1, y2) : [], aliados, paisesSinInstrumento, totalInstrumentosSinFirmar: sinFirmar.length, paisesConAliados };
  return {
    aprobadas,
    enProceso: { total: proceso.length, porEstado: Object.fromEntries([...contar(proceso, (i) => i.flujo)]) },
    anios, y1, y2, porAnio,
    temas: base.temas,
    paises: y1 && y2 ? cambios(aprobadas, paisesDe, y1, y2) : [],
    regiones, matriz, pares, tiposPorTema, aliados,
    entidades: ordenar(contar(aprobadas, nombreEntidad)).slice(0, 8),
    puentes, anioReciente: y2, anioBrechas, paisesConAliados, programasSinActividad, paisesSinInstrumento,
    instrumentosSinFirmar, totalInstrumentosSinFirmar: sinFirmar.length,
    oportunidades: coincidencias(aprobadas, ofertas),
    hallazgos: hallazgos(base),
  };
}

// ---------- Exportar ----------

export type FilaCsv = Record<string, string | number>;
/** CSV separado por «;» (como el resto de los reportes de GLOBO, que Excel abre directamente). */
export function aCsv(filas: FilaCsv[]): string {
  if (!filas.length) return '';
  const cols = Object.keys(filas[0]);
  const q = (v: string | number) => { const s = String(v ?? ''); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.join(';'), ...filas.map((f) => cols.map((c) => q(f[c])).join(';'))].join('\n');
}

export function resumenTexto(r: Resultado, filtros: string, corte: string): string {
  return [
    'Tendencias y patrones · GLOBO (vista interna: no compartir sin revisión de la Consejería)',
    `Fecha de corte: ${corte}`,
    `Filtros: ${filtros || 'ninguno'}`,
    `Interacciones aprobadas analizadas: ${num(r.aprobadas.length)}. Excluidas por estar en proceso: ${num(r.enProceso.total)}.`,
    '', 'Hallazgos:', ...r.hallazgos.map((h) => `- ${h}`),
    '', 'Fuente: GLOBO, interacciones aprobadas. Datos sintéticos de demostración.',
  ].join('\n');
}

/** Matriz objetivo × región lista para CSV, con los números formateados igual que en pantalla. */
export function matrizCsv(r: Pick<Resultado, 'matriz'>): FilaCsv[] {
  return r.matriz.map((m) => ({ Objetivo: m.tema, ...Object.fromEntries(Object.entries(m.celdas).map(([g, v]) => [g, num(v)])), Total: num(m.total) }));
}

/** Los años nunca llevan separador de miles (2026, no 2.026). */
export const anioTexto = (y: number | null) => (y === null ? '—' : String(y));
