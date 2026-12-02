// Carga inicial: sube a las hojas los datos que hoy son del prototipo (boletín de oferta, noticias simuladas, interacciones
// sintéticas y las fuentes del Vigía) para que el chat y el Vigía trabajen sobre una base real desde el primer día.
// No sube los hallazgos SIMULADOS del Vigía (origen «vigia» en el prototipo): los reales los trae la corrida.

import { NOTICIAS } from '../src/data/radar.ts';
import { generarInteracciones } from '../src/data/seed.ts';
import { FUENTES_VIGIA } from '../src/data/vigia.ts';
import { OFERTAS } from '../src/lib/oferta.ts';
import { noticiaAFila, ofertaAFila } from './repositorio/filas.ts';
import type { AlmacenHojas, Fila, Tabla } from './repositorio/hojas.ts';

const esONU = (f: { dominios: string[] }) => f.dominios.includes('news.un.org');

/** Filas listas para escribir, por tabla. */
export function filasSemillas(): Record<'ofertas' | 'noticias' | 'interacciones' | 'fuentes', Fila[]> {
  return {
    ofertas: OFERTAS.filter((o) => o.origen !== 'vigia').map((o) => ({ ...ofertaAFila(o), origen: 'boletin' })),
    noticias: NOTICIAS.filter((n) => n.origen !== 'vigia').map((n) => ({ ...noticiaAFila(n), origen: n.simulada ? 'simulada' : 'radar' })),
    interacciones: generarInteracciones().map((i) => ({ id: i.id, flujo: i.flujo, fecha_registro: i.fechaRegistro, entidad_id: i.entidadId, origen: 'semilla', datos: i })),
    // Solo los feeds de Noticias ONU (el publicador que el equipo ya tenía activo) nacen activos. El resto espera la verificación de la
    // Consejería: para activarlas, poner activa = TRUE y escribir quién la verificó en `verificada_por`.
    fuentes: FUENTES_VIGIA.map((f) => ({
      id: f.id, nombre: f.nombre, categoria: f.categoria, tipo: f.tipo, url: f.url, dominios: f.dominios, produce: f.produce, aliado_id: null, aliado_nombre: f.aliado ?? null,
      paises: [], idioma: f.idioma, activa: esONU(f), max_por_corrida: 10, verificada_por: esONU(f) ? 'Equipo GLOBO (Noticias ONU, fuente ya activa en el prototipo)' : null,
      verificada_en: esONU(f) ? (f.verificadaEn ?? '2026-12-02') : null,
    })),
  };
}

const LOTE = 500;

export function cargarSemillas(almacen: AlmacenHojas, opciones: { avance?: (t: string, n: number) => void } = {}) {
  const todas = filasSemillas();
  const cuenta: Record<string, number> = {};
  for (const tabla of ['fuentes', 'ofertas', 'noticias', 'interacciones'] as const) {
    const filas = todas[tabla];
    for (let i = 0; i < filas.length; i += LOTE) almacen.upsert(tabla as Tabla, filas.slice(i, i + LOTE));
    cuenta[tabla] = filas.length;
    opciones.avance?.(tabla, filas.length);
  }
  return cuenta;
}
