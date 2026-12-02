// Agregaciones de la medición de uso. Funciones puras sobre una lista de eventos (reales o de demostración).

import type { Dispositivo, EventoUso, Origen } from './tipos';

export const CELDAS = 10; // cuadrícula del mapa de calor: 10 × 10 sobre la página

/** Una «consulta» es toda acción que le pide información al sistema: una búsqueda, una pregunta al asistente o un filtro aplicado. */
export const esConsulta = (e: EventoUso) => e.tipo === 'busqueda' || e.tipo === 'asistente' || e.tipo === 'filtro';
const PAGINAS_DE_CONSULTA = /^\/(interacciones|oportunidades|actualidad|indices|pais|datos-abiertos)/;

export function entre(eventos: EventoUso[], desde: number, hasta: number) { return eventos.filter((e) => e.t >= desde && e.t <= hasta); }

const contar = <T>(items: T[], clave: (t: T) => string | null) => {
  const m = new Map<string, number>();
  for (const it of items) { const k = clave(it); if (k !== null && k !== '') m.set(k, (m.get(k) ?? 0) + 1); }
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'));
};
const diaDe = (t: number) => new Date(t).toISOString().slice(0, 10);

export interface Resumen { visitas: number; sesiones: number; visitantes: number; recurrentes: number; consultas: number; busquedas: number; preguntas: number; descargas: number }

export function resumen(ev: EventoUso[]): Resumen {
  const sesiones = new Set(ev.map((e) => e.sid));
  const diasPorVisitante = new Map<string, Set<string>>();
  for (const e of ev) { const s = diasPorVisitante.get(e.vid) ?? new Set<string>(); s.add(diaDe(e.t)); diasPorVisitante.set(e.vid, s); }
  // Recurrente = volvió en un día distinto al de su primera visita dentro del periodo.
  const recurrentes = [...diasPorVisitante.values()].filter((d) => d.size >= 2).length;
  return {
    visitas: ev.filter((e) => e.tipo === 'vista').length, sesiones: sesiones.size, visitantes: diasPorVisitante.size, recurrentes,
    consultas: ev.filter(esConsulta).length, busquedas: ev.filter((e) => e.tipo === 'busqueda').length,
    preguntas: ev.filter((e) => e.tipo === 'asistente').length, descargas: ev.filter((e) => e.tipo === 'descarga').length,
  };
}

export type Escala = 'dia' | 'semana' | 'mes';
/** Escala de la serie según el largo del periodo: días (hasta 31), semanas (hasta ~6 meses) o meses. */
export const escalaDe = (desde: number, hasta: number): Escala => { const dias = (hasta - desde) / 864e5; return dias <= 31 ? 'dia' : dias <= 200 ? 'semana' : 'mes'; };
const lunesDe = (t: number) => { const d = new Date(t); const dia = (d.getUTCDay() + 6) % 7; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - dia)).toISOString().slice(0, 10); };

/** Visitas agrupadas por día, semana (clave = lunes) o mes. */
export function serieVisitas(ev: EventoUso[], desde: number, hasta: number): { escala: Escala; datos: [string, number][] } {
  const escala = escalaDe(desde, hasta);
  const m = new Map<string, number>();
  for (const e of ev) if (e.tipo === 'vista') { const k = escala === 'dia' ? diaDe(e.t) : escala === 'semana' ? lunesDe(e.t) : diaDe(e.t).slice(0, 7); m.set(k, (m.get(k) ?? 0) + 1); }
  return { escala, datos: [...m.entries()].sort((a, b) => a[0].localeCompare(b[0])) };
}

export const paginasMasVistas = (ev: EventoUso[], n = 10) => contar(ev.filter((e) => e.tipo === 'vista'), (e) => e.ruta).slice(0, n);
export const busquedasFrecuentes = (ev: EventoUso[], n = 10) => contar(ev.filter((e) => e.tipo === 'busqueda'), (e) => String(e.datos.texto ?? '')).slice(0, n);
export const busquedasSinResultado = (ev: EventoUso[], n = 10) => contar(ev.filter((e) => e.tipo === 'busqueda' && Number(e.datos.resultados) === 0), (e) => String(e.datos.texto ?? '')).slice(0, n);
export const filtrosMasUsados = (ev: EventoUso[], n = 10) => contar(ev.filter((e) => e.tipo === 'filtro'), (e) => String(e.datos.faceta ?? '')).slice(0, n);

export interface Embudo { portada: number; consulta: number; accion: number }
/** Embudo por sesión: entró por la portada → hizo una consulta (o abrió una página de consulta) → descargó o se puso en contacto. */
export function embudo(ev: EventoUso[]): Embudo {
  const por = new Map<string, EventoUso[]>();
  for (const e of ev) { const l = por.get(e.sid) ?? []; l.push(e); por.set(e.sid, l); }
  let portada = 0, consulta = 0, accion = 0;
  for (const l of por.values()) {
    if (!l.some((e) => e.tipo === 'vista' && e.ruta === '/')) continue;
    portada++;
    if (!l.some((e) => esConsulta(e) || (e.tipo === 'vista' && PAGINAS_DE_CONSULTA.test(e.ruta)))) continue;
    consulta++;
    if (l.some((e) => e.tipo === 'descarga' || e.tipo === 'sugerencia' || e.tipo === 'registro')) accion++;
  }
  return { portada, consulta, accion };
}

export interface UsoAsistente { preguntas: number; sinEntender: number; porcentajeSinEntender: number; regiones: [string, number][]; temas: [string, number][]; frecuentes: [string, number][] }
export function usoAsistente(ev: EventoUso[]): UsoAsistente {
  const a = ev.filter((e) => e.tipo === 'asistente');
  const sin = a.filter((e) => e.datos.entendio === false).length;
  return {
    preguntas: a.length, sinEntender: sin, porcentajeSinEntender: a.length ? Math.round((sin / a.length) * 1000) / 10 : 0,
    regiones: contar(a, (e) => (e.datos.region ? String(e.datos.region) : null)).slice(0, 8),
    temas: contar(a, (e) => (e.datos.tema ? String(e.datos.tema) : null)).slice(0, 8),
    frecuentes: contar(a, (e) => String(e.datos.pregunta ?? '')).slice(0, 8),
  };
}

const unaPorSesion = (ev: EventoUso[]) => { const m = new Map<string, EventoUso>(); for (const e of ev) if (!m.has(e.sid)) m.set(e.sid, e); return [...m.values()]; };
export const sesionesPorDispositivo = (ev: EventoUso[]): [Dispositivo, number][] => (['celular', 'escritorio'] as const).map((d) => [d, unaPorSesion(ev).filter((e) => e.dispositivo === d).length]);
export const sesionesPorOrigen = (ev: EventoUso[]): [Origen, number][] => (['directo', 'interno', 'externo'] as const).map((o) => [o, unaPorSesion(ev).filter((e) => e.origen === o).length]);

export interface MapaCalor { ruta: string; total: number; celdas: number[][]; max: number }
/** Clics en elementos marcados con data-track, en una cuadrícula 10 × 10 sobre la página (columna = ancho, fila = alto del documento). */
export function mapaCalor(ev: EventoUso[], ruta: string): MapaCalor {
  const celdas = Array.from({ length: CELDAS }, () => Array<number>(CELDAS).fill(0));
  let total = 0;
  for (const e of ev) {
    if (e.tipo !== 'clic' || e.ruta !== ruta) continue;
    const cx = Math.min(CELDAS - 1, Math.max(0, Math.floor(Number(e.datos.cx)))), cy = Math.min(CELDAS - 1, Math.max(0, Math.floor(Number(e.datos.cy))));
    if (Number.isNaN(cx) || Number.isNaN(cy)) continue;
    celdas[cy][cx]++; total++;
  }
  return { ruta, total, celdas, max: Math.max(0, ...celdas.flat()) };
}
export const rutasConClics = (ev: EventoUso[]) => contar(ev.filter((e) => e.tipo === 'clic'), (e) => e.ruta);
export const elementosMasClicados = (ev: EventoUso[], n = 10) => contar(ev.filter((e) => e.tipo === 'clic'), (e) => String(e.datos.id ?? '')).slice(0, n);
