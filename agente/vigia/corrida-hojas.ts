// Corrida del Vigía sobre hojas de cálculo (Apps Script): lee las fuentes de la hoja `fuentes`, corre la misma lógica de
// `correrVigia`, publica en `noticias`/`ofertas` y deja el informe en `vigia_corridas`.
// El HTTP se inyecta (`traerVarios`): en Apps Script es UrlFetchApp.fetchAll (en paralelo); en las pruebas, un texto fijo.

import type { FuenteVigia } from '../../src/data/vigia.ts';
import type { ClienteLLM } from '../llm.ts';
import { leerRss } from '../ingesta/rss.ts';
import type { AlmacenHojas } from '../repositorio/hojas.ts';
import { correrVigia, type ResultadoCorrida } from './correr.ts';
import { filasDeHallazgos } from './publicar.ts';
import type { ItemRecolectado } from './clasificar.ts';

export interface DepsCorridaHojas {
  almacen: AlmacenHojas;
  llm: ClienteLLM;
  /** Descarga varias URLs a la vez. Devuelve el texto de cada una, o un Error si falló. */
  traerVarios: (urls: string[]) => (string | Error)[];
  hoy: string;
  /** Tope de clasificaciones con IA por corrida (VIGIA_MAX_IA). En Apps Script: 30 a 40. */
  maxIA: number;
  hayTiempo?: () => boolean;
  /** Total de llamadas HTTP de la ejecución (fuentes + IA), para registrar el gasto de cuota. */
  llamadasHttp?: () => number;
  ahora?: () => number;
}

export interface ResumenCorrida {
  nuevas: number;
  descartadas: number;
  conIA: number;
  sinIA: number;
  cortada: boolean;
  fuentes: ResultadoCorrida['informe'];
}

const sumarDias = (iso: string, d: number) => new Date(Date.parse(iso) + d * 864e5).toISOString().slice(0, 10);

export async function vigiaEnHojas(d: DepsCorridaHojas): Promise<ResumenCorrida> {
  const ahora = d.ahora ?? Date.now;
  const inicio = ahora();
  const filas = d.almacen.leer('fuentes').filter((f) => f.activa === true && f.verificada_por);
  const fuentes: FuenteVigia[] = filas.map((f) => ({
    id: Number(f.id), nombre: String(f.nombre), categoria: f.categoria as FuenteVigia['categoria'], tipo: f.tipo as FuenteVigia['tipo'], url: String(f.url),
    dominios: f.dominios as string[], produce: f.produce as string[], aliado: (f.aliado_nombre as string | null) ?? undefined, idioma: String(f.idioma), activa: true,
    verificadaPor: (f.verificada_por as string | null) ?? undefined, verificadaEn: (f.verificada_en as string | null) ?? undefined,
  }));

  // Lectura en paralelo de todas las fuentes RSS (una sola llamada a fetchAll).
  const rss = fuentes.filter((f) => f.tipo === 'rss');
  const respuestas = new Map(rss.map((f, i) => [f.url, i] as const));
  const textos = rss.length ? d.traerVarios(rss.map((f) => f.url)) : [];
  const leer = async (f: FuenteVigia): Promise<ItemRecolectado[]> => {
    if (f.tipo !== 'rss') throw new Error(`Tipo de fuente «${f.tipo}» aún no soportado (fase C)`);
    const t = textos[respuestas.get(f.url)!];
    if (t instanceof Error) throw t;
    if (typeof t !== 'string') throw new Error('Sin respuesta');
    return leerRss(t).map((i) => ({ titulo: i.titulo, enlace: i.enlace, texto: i.resumen, fecha: i.fecha }));
  };

  // Lo publicado en los últimos 30 días, para no duplicar.
  const desde = sumarDias(d.hoy, -30);
  const previos = [
    ...d.almacen.leer('noticias').filter((n) => String(n.fecha) >= desde).map((n) => ({ url: String(n.url ?? n.fuente_url), titulo: String(n.titular) })),
    ...d.almacen.leer('ofertas').filter((o) => String(o.creado_en).slice(0, 10) >= desde).map((o) => ({ url: String(o.url), titulo: String(o.nombre) })),
  ];

  const r = await correrVigia({ fuentes, leer, llm: d.llm, previos, hoy: d.hoy, maxIA: d.maxIA, hayTiempo: d.hayTiempo });

  // 7. Publicar
  const { noticias, ofertas } = filasDeHallazgos(r.hallazgos, fuentes, d.hoy);
  if (noticias.length) d.almacen.upsert('noticias', noticias);
  if (ofertas.length) d.almacen.upsert('ofertas', ofertas);
  const ts = new Date(ahora()).toISOString();
  for (const inf of r.informe) {
    const f = fuentes.find((x) => x.nombre === inf.fuente);
    if (f) d.almacen.actualizar('fuentes', f.id, { ultima_lectura: ts, ultimo_error: inf.error ?? null });
  }
  // 8. Informe de la corrida
  d.almacen.insertar('vigia_corridas', [{
    inicio: new Date(inicio).toISOString(), fin: ts, leidas: r.informe.reduce((s, i) => s + i.leidas, 0), nuevas: r.hallazgos.length, descartadas: r.descartes.length,
    con_ia: r.conIA, sin_ia: r.sinIA, errores: r.informe.filter((i) => i.error), informe: r.descartes.slice(0, 100),
    llamadas_http: d.llamadasHttp?.() ?? null, duracion_s: Math.round((ahora() - inicio) / 1000), cortada: r.cortada,
  }]);
  return { nuevas: r.hallazgos.length, descartadas: r.descartes.length, conIA: r.conIA, sinIA: r.sinIA, cortada: r.cortada, fuentes: r.informe };
}
