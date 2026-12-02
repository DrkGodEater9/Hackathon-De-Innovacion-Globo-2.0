// Radar automático: convierte las notas de las fuentes de noticias en noticias del radar (página Actualidad y agente Actualidad).
// Pasos: validar (dominio, https, antigüedad) → deduplicar → clasificar (IA hasta el tope; si no, palabras + prefiltro) → publicar.
// Es lógica pura con dependencias inyectadas: la usa la corrida programada (vigia/corrida-hojas.ts) y las pruebas sin internet.

import { IMAGEN_AMBITO, type Noticia } from '../../src/data/radar.ts';
import { enDominio, type FuenteVigia } from '../../src/data/vigia.ts';
import { esDuplicado, mencionaCiudad } from '../../src/lib/vigia.ts';
import type { ClienteLLM } from '../llm.ts';
import { noticiaAFila } from '../repositorio/filas.ts';
import { clasificar } from './clasificar.ts';
import type { ItemRss } from './rss.ts';

export interface DepsRadar {
  /** Fuentes activas y verificadas que producen noticias. */
  fuentes: FuenteVigia[];
  /** Notas leídas de cada fuente (o el error de lectura). */
  leer: (f: FuenteVigia) => ItemRss[] | Error;
  llm: ClienteLLM;
  /** URL y titular de lo ya publicado (para no duplicar). */
  previos: { url: string; titulo: string }[];
  hoy: string;
  /** Tope de clasificaciones con IA por corrida (RADAR_MAX_IA). El resto se clasifica por palabras. */
  maxIA: number;
  maxPorFuente?: number;
  /** El radar es actualidad: solo notas de los últimos N días (7 por defecto). */
  diasMaximos?: number;
  hayTiempo?: () => boolean;
}

export interface DescarteRadar { fuente: string; titulo: string; url: string; motivo: string }
export interface ResultadoRadar {
  noticias: Noticia[];
  /** Ids de las noticias que clasificó la IA (las demás quedan «pendientes de lectura»). */
  clasificadasConIA: Set<string>;
  descartes: DescarteRadar[];
  conIA: number;
  sinIA: number;
  cortada: boolean;
}

function hash(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}
export const idNoticiaRadar = (url: string) => `RD-${hash(url)}`;
const diasEntre = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export async function correrRadar(d: DepsRadar): Promise<ResultadoRadar> {
  const noticias: Noticia[] = [];
  const descartes: DescarteRadar[] = [];
  const clasificadasConIA = new Set<string>();
  const vistos = [...d.previos];
  let conIA = 0, sinIA = 0, cortada = false;
  const sinTiempo = () => !!d.hayTiempo && !d.hayTiempo();

  for (const f of d.fuentes) {
    if (sinTiempo()) { cortada = true; break; }
    const leidas = d.leer(f);
    if (leidas instanceof Error) continue; // el error de la fuente ya lo anota la corrida del Vigía
    for (const it of leidas.slice(0, d.maxPorFuente ?? 10)) {
      if (sinTiempo()) { cortada = true; break; }
      const descartar = (motivo: string) => descartes.push({ fuente: f.nombre, titulo: it.titulo, url: it.enlace, motivo });
      if (!enDominio(it.enlace, f.dominios)) { descartar(`Enlace fuera de los dominios de ${f.nombre}`); continue; }
      const dias = diasEntre(it.fecha, d.hoy);
      if (dias > (d.diasMaximos ?? 7) || dias < -1) { descartar('Fuera de la ventana de actualidad'); continue; }
      if (esDuplicado({ url: it.enlace, titulo: it.titulo }, vistos)) { descartar('Duplicado'); continue; }
      vistos.push({ url: it.enlace, titulo: it.titulo });

      const usarIA = d.llm.disponible && conIA < d.maxIA;
      const c = await clasificar(it, usarIA ? d.llm : SIN_IA);
      if (c.conIA) conIA++; else sinIA++;
      if (!c.relevante) { descartar('No relevante para Bogotá (IA)'); continue; }
      // Sin IA no hay juicio de relevancia: solo pasa lo que menciona a Bogotá, ciudades o la región, un aliado o un proyecto.
      if (!c.conIA && !c.aliados.length && !c.proyecto && !mencionaCiudad(`${it.titulo} ${it.resumen}`)) { descartar('No pasa el prefiltro del radar'); continue; }

      const ambito = c.ambito;
      const id = idNoticiaRadar(it.enlace);
      if (c.conIA) clasificadasConIA.add(id);
      noticias.push({
        id, fecha: it.fecha, hora: it.hora, titular: it.titulo, resumen: c.resumen, ambito, senal: c.senal,
        paises: c.paises, aliados: c.aliados, proyecto: c.proyecto, lectura: c.lectura, pdd: c.pdd,
        fuente: { nombre: f.nombre, url: it.enlace, tipo: 'nota' },
        // La foto de la nota si el feed la trae (https); si no, la ilustración propia del ámbito.
        imagen: it.imagen ?? IMAGEN_AMBITO[ambito], imagenAlt: it.imagen ? `Imagen de la nota: ${it.titulo}`.slice(0, 200) : `Ilustración de la sección ${ambito}`,
        url: it.enlace, simulada: false, origen: 'radar',
      });
    }
  }
  return { noticias, clasificadasConIA, descartes, conIA, sinIA, cortada };
}

const SIN_IA: ClienteLLM = { disponible: false, proveedores: [], completar: () => Promise.reject(new Error('sin IA')) };

/** Filas para la pestaña `noticias`, con las mismas columnas que usa el Vigía. */
export const filasDeRadar = (ns: Noticia[], fuentes: Pick<FuenteVigia, 'id' | 'nombre'>[], conIA: Set<string>) => {
  const porNombre = new Map(fuentes.map((f) => [f.nombre, f.id]));
  return ns.map((n) => ({
    ...noticiaAFila(n), origen: 'radar', clasificada_con_ia: conIA.has(n.id), estado_revision: 'sin_revisar', revisada: false,
    fuente_vigia_id: porNombre.get(n.fuente.nombre) ?? null,
  }));
};
