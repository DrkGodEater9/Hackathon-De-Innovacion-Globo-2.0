// Una corrida del Vigía (plan §4): recolectar → validar → deduplicar → prefiltrar → clasificar → reglas.
// Es una función pura con dependencias inyectadas: la usan la Edge Function `vigia` y las pruebas (sin internet).

import { enDominio, type FuenteVigia } from '../../src/data/vigia.ts';
import { armarHallazgo, esDuplicado, pasaPrefiltro, reglasFinales, type Hallazgo } from '../../src/lib/vigia.ts';
import type { ClienteLLM } from '../llm.ts';
import { clasificarHallazgo, clasificarSinIA, type ItemRecolectado } from './clasificar.ts';

export interface DepsCorrida {
  fuentes: FuenteVigia[];
  leer: (f: FuenteVigia) => Promise<ItemRecolectado[]>;
  llm: ClienteLLM;
  /** URL y titular de lo publicado en los últimos 30 días (para no duplicar). */
  previos: { url: string; titulo: string }[];
  hoy: string;
  /** Máximo de clasificaciones con IA por corrida (VIGIA_MAX_IA). El resto se clasifica por palabras. */
  maxIA: number;
  maxPorFuente?: number;
  diasMaximos?: number;
  /** Apps Script corta cada ejecución a los 6 minutos: si devuelve false, la corrida termina con elegancia y lo dice. */
  hayTiempo?: () => boolean;
}

export interface Descarte { fuente: string; titulo: string; url: string; motivo: string }
export interface InformeFuente { fuente: string; leidas: number; nuevas: number; descartadas: number; error?: string }
export interface ResultadoCorrida { hallazgos: Hallazgo[]; descartes: Descarte[]; informe: InformeFuente[]; conIA: number; sinIA: number; cortada: boolean }

function hash(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}
export const idHallazgo = (url: string) => `VG-${hash(url)}`;
const diasEntre = (a: string, b: string) => Math.round((new Date(b).getTime() - new Date(a).getTime()) / 864e5);

export async function correrVigia(d: DepsCorrida): Promise<ResultadoCorrida> {
  const hallazgos: Hallazgo[] = [];
  const descartes: Descarte[] = [];
  const informe: InformeFuente[] = [];
  const vistos = [...d.previos];
  let conIA = 0, sinIA = 0;
  let cortada = false;
  const sinTiempo = () => !!d.hayTiempo && !d.hayTiempo();

  for (const f of d.fuentes.filter((x) => x.activa)) {
    if (sinTiempo()) { cortada = true; break; }
    const inf: InformeFuente = { fuente: f.nombre, leidas: 0, nuevas: 0, descartadas: 0 };
    informe.push(inf);
    let items: ItemRecolectado[];
    try {
      items = (await d.leer(f)).slice(0, d.maxPorFuente ?? 10);
    } catch (e) {
      inf.error = (e as Error).message.slice(0, 300);
      continue;
    }
    inf.leidas = items.length;
    const descartar = (it: ItemRecolectado, motivo: string) => { descartes.push({ fuente: f.nombre, titulo: it.titulo, url: it.enlace, motivo }); inf.descartadas++; };

    for (const it of items) {
      if (sinTiempo()) { cortada = true; break; }
      // 2. Validar: dominio de la fuente, https y antigüedad
      if (!enDominio(it.enlace, f.dominios)) { descartar(it, `Enlace fuera de los dominios de ${f.nombre}`); continue; }
      if (diasEntre(it.fecha, d.hoy) > (d.diasMaximos ?? 30)) { descartar(it, 'Publicado hace más de 30 días'); continue; }
      // 3. Deduplicar: misma URL o titular casi igual
      if (esDuplicado({ url: it.enlace, titulo: it.titulo }, vistos)) { descartar(it, 'Duplicado'); continue; }
      vistos.push({ url: it.enlace, titulo: it.titulo });
      // 4. Prefiltro barato por palabras del plan + Bogotá/ciudades/América Latina
      if (!pasaPrefiltro(`${it.titulo} ${it.texto}`)) { descartar(it, 'No pasa el prefiltro del plan'); continue; }
      // 5. Clasificar (IA hasta el tope; luego por palabras)
      const usarIA = d.llm.disponible && conIA < d.maxIA;
      const { c, conIA: viaIA } = usarIA
        ? await clasificarHallazgo(it, f, d.llm)
        : { c: clasificarSinIA(it, f.aliado ?? f.nombre, f.aliado ?? null), conIA: false };
      if (viaIA) conIA++; else sinIA++;
      // 6. Reglas: no relevante, cierre vencido, relevancia baja
      if (!c.relevante) { descartar(it, 'No relevante para Bogotá'); continue; }
      if (c.cierre && c.cierre < d.hoy) { descartar(it, 'Cierre vencido'); continue; }
      const h = reglasFinales(armarHallazgo({ id: idHallazgo(it.enlace), url: it.enlace, titulo: it.titulo, fecha: it.fecha }, f, c, viaIA));
      if ('motivo' in h) { descartar(it, h.motivo); continue; }
      if (!viaIA) h.avisos.push('Clasificado por palabras: pendiente de lectura');
      hallazgos.push(h);
      inf.nuevas++;
    }
  }
  return { hallazgos, descartes, informe, conIA, sinIA, cortada };
}
