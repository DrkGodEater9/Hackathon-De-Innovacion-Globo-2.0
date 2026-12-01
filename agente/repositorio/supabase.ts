// Datos desde Supabase por su API REST (PostgREST). Solo usa fetch: funciona en Node y en Deno.
// Las tablas están en supabase/migrations. Se leen con la llave de servicio, que vive solo en el backend.

import type { Noticia } from '../../src/data/radar.ts';
import type { Interaccion } from '../../src/data/types.ts';
import type { Oferta } from '../../src/lib/oferta.ts';
import { programaPorCodigo } from '../../src/data/pdd.ts';
import type { SubtipoHallazgo, TipoHallazgo } from '../../src/data/vigia.ts';
import { hallazgoDeNoticia, hallazgoDeOferta, type Hallazgo } from '../../src/lib/vigia.ts';
import type { ConteoInteres, RegistroUso, Repositorio } from './tipos.ts';

/** Columnas del Vigía en noticias y ofertas (migración 20261202000000_vigia.sql). Opcionales: las filas antiguas no las tienen. */
export interface ColumnasVigia {
  origen?: string; pdd_objetivo?: number | null; pdd_programas?: number[] | null; pdd_metas?: number[] | null; organizacion?: string | null;
  es_aliado?: boolean | null; relevancia?: number | null; justificacion?: string | null; evidencia?: string | null; estado_revision?: string;
  tipo_hallazgo?: string | null; subtipo_hallazgo?: string | null; clasificada_con_ia?: boolean;
}

const CACHE_MS = 5 * 60_000;
const PAGINA = 1000;

export interface FilaOferta extends ColumnasVigia {
  id: string; nombre: string; descripcion: string; tipo: string; cierre: string | null; url: string;
  paises: string[]; oferentes: string[]; aliado_ids: string[]; relacion: string; financiacion: string;
  modalidad: string; publico: string[]; temas: string[]; nivel: string[]; elegibilidad: string;
}
export interface FilaNoticia extends ColumnasVigia {
  id: string; fecha: string; hora: string | null; titular: string; resumen: string; ambito: string; senal: string;
  paises: string[]; aliados: string[]; proyecto: string | null; lectura: string; imagen: string | null; imagen_alt: string | null;
  fuente_nombre: string; fuente_url: string; fuente_tipo: 'nota' | 'referencia'; url: string | null; simulada: boolean;
}

export const filaAOferta = (f: FilaOferta): Oferta => ({
  id: f.id, n: f.nombre, d: f.descripcion, t: f.tipo, f: f.cierre ?? '', u: f.url, origen: f.origen === 'vigia' ? 'vigia' : 'boletin',
  paises: f.paises ?? [], oferentes: f.oferentes ?? [], aliadoIds: f.aliado_ids ?? [], relacion: f.relacion, financiacion: f.financiacion,
  modalidad: f.modalidad, publico: f.publico ?? [], temas: f.temas ?? [], nivel: f.nivel ?? [], elegibilidad: f.elegibilidad,
  // Se recalculan con la fecha de referencia en las herramientas.
  dias: 0, estado: 'Abierta', cierre: '',
});
export const ofertaAFila = (o: Oferta): FilaOferta => ({
  id: o.id, nombre: o.n, descripcion: o.d, tipo: o.t, cierre: o.f, url: o.u, paises: o.paises, oferentes: o.oferentes, aliado_ids: o.aliadoIds,
  relacion: o.relacion, financiacion: o.financiacion, modalidad: o.modalidad, publico: o.publico, temas: o.temas, nivel: o.nivel, elegibilidad: o.elegibilidad,
});
export const filaANoticia = (f: FilaNoticia): Noticia => ({
  id: f.id, fecha: f.fecha, hora: f.hora ?? '', titular: f.titular, resumen: f.resumen, ambito: f.ambito as Noticia['ambito'], senal: f.senal as Noticia['senal'],
  paises: f.paises ?? [], aliados: f.aliados ?? [], proyecto: f.proyecto ?? undefined, lectura: f.lectura ?? '',
  imagen: f.imagen ?? '', imagenAlt: f.imagen_alt ?? '', fuente: { nombre: f.fuente_nombre, url: f.fuente_url, tipo: f.fuente_tipo },
  url: f.url ?? undefined, simulada: f.simulada,
});
export const noticiaAFila = (n: Noticia): FilaNoticia => ({
  id: n.id, fecha: n.fecha, hora: n.hora || null, titular: n.titular, resumen: n.resumen, ambito: n.ambito, senal: n.senal, paises: n.paises,
  aliados: n.aliados, proyecto: n.proyecto ?? null, lectura: n.lectura, imagen: n.imagen || null, imagen_alt: n.imagenAlt || null,
  fuente_nombre: n.fuente.nombre, fuente_url: n.fuente.url, fuente_tipo: n.fuente.tipo, url: n.url ?? null, simulada: n.simulada,
});

/** Si la fila la publicó el Vigía, usa su clasificación guardada; si no, la reclasifica por palabras. */
function conClasificacion(base: Hallazgo, f: ColumnasVigia): Hallazgo {
  if (f.origen !== 'vigia' || f.relevancia == null) return base;
  const programas = (f.pdd_programas ?? []).filter((p) => programaPorCodigo.has(p));
  return {
    ...base, origen: 'vigia', tipo: (f.tipo_hallazgo as TipoHallazgo) ?? base.tipo, subtipo: (f.subtipo_hallazgo as SubtipoHallazgo) ?? base.subtipo,
    organizacion: f.organizacion ?? base.organizacion, esAliado: f.es_aliado ?? base.esAliado, relevancia: f.relevancia,
    justificacion: f.justificacion ?? base.justificacion, evidencia: f.evidencia ?? undefined, conIA: f.clasificada_con_ia ?? true,
    pdd: { objetivo: f.pdd_objetivo ?? base.pdd.objetivo, programas, metas: f.pdd_metas ?? [], proyecto: base.pdd.proyecto },
    sectores: [...new Set(programas.flatMap((p) => programaPorCodigo.get(p)?.sectores ?? []))],
  };
}

export interface ClienteRest {
  leerTodo<T>(tabla: string, consulta?: string): Promise<T[]>;
  insertar(tabla: string, filas: unknown[], opciones?: { upsert?: boolean; conflicto?: string }): Promise<void>;
  actualizar(tabla: string, filtro: string, cambios: Record<string, unknown>): Promise<void>;
}

export function crearClienteRest(url: string, llave: string): ClienteRest {
  const base = url.replace(/\/$/, '') + '/rest/v1';
  const headers = { apikey: llave, Authorization: `Bearer ${llave}`, 'Content-Type': 'application/json' };
  const falla = async (r: Response, que: string) => {
    throw new Error(`Supabase ${que}: HTTP ${r.status} ${(await r.text().catch(() => '')).slice(0, 200)}`);
  };
  return {
    async leerTodo<T>(tabla: string, consulta = 'select=*') {
      const out: T[] = [];
      for (let desde = 0; ; desde += PAGINA) {
        const r = await fetch(`${base}/${tabla}?${consulta}`, { headers: { ...headers, Range: `${desde}-${desde + PAGINA - 1}`, 'Range-Unit': 'items' } });
        if (!r.ok) await falla(r, `leer ${tabla}`);
        const filas = (await r.json()) as T[];
        out.push(...filas);
        if (filas.length < PAGINA) return out;
      }
    },
    async insertar(tabla, filas, opciones = {}) {
      if (!filas.length) return;
      const q = opciones.conflicto ? `?on_conflict=${opciones.conflicto}` : '';
      const prefer = ['return=minimal', ...(opciones.upsert ? ['resolution=merge-duplicates'] : [])].join(',');
      const r = await fetch(`${base}/${tabla}${q}`, { method: 'POST', headers: { ...headers, Prefer: prefer }, body: JSON.stringify(filas) });
      if (!r.ok) await falla(r, `insertar en ${tabla}`);
    },
    async actualizar(tabla, filtro, cambios) {
      const r = await fetch(`${base}/${tabla}?${filtro}`, { method: 'PATCH', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify(cambios) });
      if (!r.ok) await falla(r, `actualizar ${tabla}`);
    },
  };
}

export function crearRepositorioSupabase(url: string, llave: string): Repositorio {
  const rest = crearClienteRest(url, llave);
  const cache = new Map<string, { hasta: number; datos: unknown }>();
  async function conCache<T>(clave: string, cargar: () => Promise<T>): Promise<T> {
    const c = cache.get(clave);
    if (c && c.hasta > Date.now()) return c.datos as T;
    const datos = await cargar();
    cache.set(clave, { hasta: Date.now() + CACHE_MS, datos });
    return datos;
  }
  return {
    nombre: 'supabase',
    // Las oportunidades del Vigía sin fecha de cierre solo se ven en la bandeja, no en el boletín.
    ofertas: () => conCache('ofertas', async () => (await rest.leerTodo<FilaOferta>('ofertas', 'select=*&cierre=not.is.null&order=cierre.desc')).map(filaAOferta)),
    noticias: () => conCache('noticias', async () => (await rest.leerTodo<FilaNoticia>('noticias', 'select=*&order=fecha.desc,hora.desc')).map(filaANoticia)),
    interacciones: () => conCache('interacciones', async () => (await rest.leerTodo<{ datos: Interaccion }>('interacciones', 'select=datos&order=id')).map((f) => f.datos)),
    hallazgos: (hoy: string) => conCache(`hallazgos:${hoy}`, async () => {
      const [ofertas, noticias] = await Promise.all([
        rest.leerTodo<FilaOferta>('ofertas', `select=*&or=(cierre.gte.${hoy},cierre.is.null)&estado_revision=neq.descartado`),
        rest.leerTodo<FilaNoticia>('noticias', 'select=*&estado_revision=neq.descartado&order=fecha.desc'),
      ]);
      return [
        ...ofertas.map((f) => conClasificacion(hallazgoDeOferta({ ...filaAOferta(f), f: f.cierre ?? hoy }), f)).map((h, i) => (ofertas[i].cierre ? h : { ...h, cierre: null })),
        ...noticias.map((f) => conClasificacion(hallazgoDeNoticia(filaANoticia(f)), f)),
      ];
    }),
    intereses: () => conCache('intereses', async () => {
      const filas = await rest.leerTodo<{ hallazgo_id: string; intereses: number; comentarios: number }>('intereses_resumen', 'select=hallazgo_id,intereses,comentarios');
      return new Map<string, ConteoInteres>(filas.map((f) => [f.hallazgo_id, { total: Number(f.intereses), comentarios: Number(f.comentarios) }]));
    }),
    async registrarInteres(r) {
      try {
        await rest.insertar('intereses', [{ hallazgo_tipo: r.tipo, hallazgo_id: r.clave, perfil: r.perfil ?? null, comentario: r.comentario ?? null, huella: r.huella }]);
        cache.delete('intereses');
        return true;
      } catch (e) {
        if (/HTTP 409|duplicate key/.test((e as Error).message)) return false; // misma huella el mismo día
        throw e;
      }
    },
    async registrarUso(r: RegistroUso) {
      await rest.insertar('chat_logs', [{
        agentes: r.agentes, proveedor: r.proveedor ?? null, modelo: r.modelo ?? null, ms: r.ms, herramientas: r.herramientas,
        bloqueo: r.bloqueo ?? null, con_sesion: r.conSesion, error: r.error?.slice(0, 500) ?? null,
        tokens_entrada: r.tokensEntrada ?? null, tokens_salida: r.tokensSalida ?? null,
      }]);
    },
  };
}
