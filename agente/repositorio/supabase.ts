// Datos desde Supabase por su API REST (PostgREST). Solo usa fetch: funciona en Node y en Deno.
// Las tablas están en supabase/migrations. Se leen con la llave de servicio, que vive solo en el backend.

import type { Interaccion } from '../../src/data/types.ts';
import { hallazgoDeNoticia, hallazgoDeOferta } from '../../src/lib/vigia.ts';
import { conClasificacion, filaANoticia, filaAOferta, type FilaNoticia, type FilaOferta } from './filas.ts';
import type { ConteoInteres, RegistroUso, Repositorio } from './tipos.ts';

// Se reexportan para que los imports existentes (entradas/supabase.ts) sigan funcionando.
export { filaANoticia, filaAOferta, noticiaAFila, ofertaAFila, type ColumnasVigia, type FilaNoticia, type FilaOferta } from './filas.ts';

const CACHE_MS = 5 * 60_000;
const PAGINA = 1000;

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
