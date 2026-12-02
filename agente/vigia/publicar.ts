// Publica los hallazgos de una corrida en las tablas que ya leen la página y el chat (plan del Vigía §7):
// noticia → `noticias`; oportunidad, premio, evento y llamado de red → `ofertas`. No se crea una base paralela.
// Las filas salen con los mismos nombres de columna que las hojas (ver ESQUEMAS en repositorio/hojas.ts).

import { IMAGEN_AMBITO, type Noticia } from '../../src/data/radar.ts';
import type { FuenteVigia } from '../../src/data/vigia.ts';
import { enriquecerOferta } from '../../src/lib/oferta.ts';
import type { Hallazgo } from '../../src/lib/vigia.ts';
import { noticiaAFila, ofertaAFila } from '../repositorio/filas.ts';

const TIPO_OFERTA_DE: Record<string, string> = { beca: 'Educación y becas', premio: 'Premios', fondo: 'Subvenciones' };
const AMBITO_DE_TIPO: Record<string, Noticia['ambito']> = { noticia: 'Cooperación', red: 'Ciudades y redes', evento: 'Eventos y producciones', premio: 'Cooperación', oportunidad: 'Cooperación' };

export const columnasVigia = (h: Hallazgo) => ({
  origen: 'vigia', tipo_hallazgo: h.tipo, subtipo_hallazgo: h.subtipo, pdd_objetivo: h.pdd.objetivo, pdd_programas: h.pdd.programas, pdd_metas: h.pdd.metas,
  organizacion: h.organizacion, es_aliado: h.esAliado, relevancia: h.relevancia, justificacion: h.justificacion, evidencia: h.evidencia ?? null,
  clasificada_con_ia: h.conIA, estado_revision: 'sin_revisar',
});

export function filasDeHallazgos(hallazgos: Hallazgo[], fuentes: Pick<FuenteVigia, 'id' | 'nombre'>[], hoy: string) {
  const porNombre = new Map(fuentes.map((f) => [f.nombre, f]));
  const noticias: Record<string, unknown>[] = [];
  const ofertas: Record<string, unknown>[] = [];
  for (const h of hallazgos) {
    const f = porNombre.get(h.fuente.nombre);
    if (!f) continue;
    if (h.tipo === 'noticia') {
      const ambito = h.pdd.proyecto ? 'Proyectos de Bogotá' : AMBITO_DE_TIPO[h.tipo];
      const n: Noticia = {
        id: h.id, fecha: h.fecha, hora: '', titular: h.titulo, resumen: h.resumen, ambito, senal: 'seguimiento', paises: [], aliados: h.esAliado ? [h.organizacion] : [],
        proyecto: h.pdd.proyecto ?? undefined, lectura: h.lectura, imagen: IMAGEN_AMBITO[ambito], imagenAlt: `Ilustración de la sección ${ambito}`,
        fuente: { nombre: f.nombre, url: h.url, tipo: 'nota' }, url: h.url, simulada: false,
      };
      noticias.push({ ...noticiaAFila(n), ...columnasVigia(h), fuente_vigia_id: f.id });
    } else {
      const o = enriquecerOferta({ n: h.titulo, d: h.resumen, t: TIPO_OFERTA_DE[h.subtipo] ?? 'Convocatorias', f: h.cierre ?? hoy, u: h.url }, hoy);
      ofertas.push({ ...ofertaAFila(o), id: h.id, cierre: h.cierre, ...columnasVigia(h), fuente_id: f.id });
    }
  }
  return { noticias, ofertas };
}
