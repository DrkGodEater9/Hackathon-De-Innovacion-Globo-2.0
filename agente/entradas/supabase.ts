// Entradas para las Edge Functions de Supabase (Deno). `npm run supabase:construir` las empaqueta en
// supabase/functions/<funcion>/agente.bundle.js para que Deno no tenga que resolver los imports del frontend.
//
// Variables (Supabase ya inyecta SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en las funciones):
//   GROQ_API_KEY / GEMINI_API_KEY / OPENROUTER_API_KEY …   llaves gratuitas (ver .env.example)
//   CRON_TOKEN             secreto compartido con las tareas programadas (pg_cron)
//   ORIGENES_PERMITIDOS    p. ej. https://usuario.github.io

import type { LeerEnv } from '../config.ts';
import { leerConfig } from '../config.ts';
import { crearManejador } from '../http.ts';
import { clasificar } from '../ingesta/clasificar.ts';
import { imagenDeHtml, leerRss } from '../ingesta/rss.ts';
import { crearClienteLLM } from '../llm.ts';
import { crearClienteRest, crearRepositorioSupabase, noticiaAFila, ofertaAFila } from '../repositorio/supabase.ts';
import { IMAGEN_AMBITO, type Noticia } from '../../src/data/radar.ts';
import { enriquecerOferta, type OfertaRaw } from '../../src/lib/oferta.ts';

function base(env: LeerEnv) {
  const url = env('SUPABASE_URL');
  const llave = env('SUPABASE_SERVICE_ROLE_KEY') ?? env('SUPABASE_SECRET_KEY');
  if (!url || !llave) throw new Error('Faltan SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY');
  const config = leerConfig(env);
  return { url, llave, config, llm: crearClienteLLM(config.proveedores, config.timeoutMs) };
}

const respuesta = (cuerpo: unknown, estado = 200) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } });
const autorizado = (req: Request, env: LeerEnv) => {
  const token = env('CRON_TOKEN');
  return !!token && req.headers.get('x-globo-token') === token;
};

// ---------- /functions/v1/chat ----------

let manejadorChat: ((req: Request, ip: string) => Promise<Response>) | null = null;
export function manejarChat(req: Request, env: LeerEnv) {
  if (!manejadorChat) {
    const b = base(env);
    manejadorChat = crearManejador({ repo: crearRepositorioSupabase(b.url, b.llave), llm: b.llm, config: b.config }, {
      origenes: (env('ORIGENES_PERMITIDOS') ?? '*').split(',').map((s) => s.trim()).filter(Boolean),
      limitePublico: b.config.limitePublico,
      limiteSesion: b.config.limiteSesion,
    });
  }
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || req.headers.get('cf-connecting-ip') || 'desconocida';
  return manejadorChat(req, ip);
}

// ---------- /functions/v1/ingesta-noticias (diaria, desde pg_cron) ----------

function hash(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}

async function traer(url: string, ms = 15_000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { 'User-Agent': 'GLOBO-Radar/1.0 (+bogota.gov.co)', Accept: 'application/rss+xml, application/xml, text/xml, text/html' } });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.text();
  } finally {
    clearTimeout(t);
  }
}

interface Fuente { id: number; nombre: string; url_rss: string; sitio: string; max_por_corrida: number | null }

export async function manejarIngesta(req: Request, env: LeerEnv) {
  if (!autorizado(req, env)) return respuesta({ error: 'no_autorizado' }, 401);
  const b = base(env);
  const rest = crearClienteRest(b.url, b.llave);
  const fuentes = await rest.leerTodo<Fuente>('fuentes_noticias', 'select=id,nombre,url_rss,sitio,max_por_corrida&activa=eq.true');
  const maxTotal = Number(env('INGESTA_MAX_NUEVAS') ?? 15);
  const informe: Record<string, unknown>[] = [];
  let nuevasTotal = 0;

  for (const f of fuentes) {
    if (nuevasTotal >= maxTotal) break;
    try {
      const items = leerRss(await traer(f.url_rss)).slice(0, 30);
      const urls = items.map((i) => i.enlace);
      const existentes = urls.length
        ? new Set((await rest.leerTodo<{ url: string }>('noticias', `select=url&url=in.(${urls.map((u) => `"${u.replace(/"/g, '')}"`).join(',')})`)).map((x) => x.url))
        : new Set<string>();
      const nuevas = items.filter((i) => !existentes.has(i.enlace)).slice(0, Math.min(f.max_por_corrida ?? 5, maxTotal - nuevasTotal));
      const filas = [];
      let descartadas = 0;
      for (const item of nuevas) {
        const c = await clasificar(item, b.llm);
        if (!c.relevante) { descartadas++; continue; }
        let imagen = item.imagen;
        if (!imagen) imagen = await traer(item.enlace, 8000).then(imagenDeHtml).catch(() => undefined);
        const n: Noticia = {
          id: `RSS-${hash(item.enlace)}`, fecha: item.fecha, hora: item.hora, titular: item.titulo, resumen: c.resumen, ambito: c.ambito, senal: c.senal,
          paises: c.paises, aliados: c.aliados, proyecto: c.proyecto, lectura: c.lectura,
          imagen: imagen ?? IMAGEN_AMBITO[c.ambito], imagenAlt: imagen ? `Imagen de la nota: ${item.titulo}` : `Ilustración de la sección ${c.ambito}`,
          fuente: { nombre: f.nombre, url: item.enlace, tipo: 'nota' }, url: item.enlace, simulada: false,
        };
        filas.push({ ...noticiaAFila(n), fuente_id: f.id, clasificada_con_ia: c.conIA });
      }
      await rest.insertar('noticias', filas, { upsert: true, conflicto: 'id' });
      await rest.actualizar('fuentes_noticias', `id=eq.${f.id}`, { ultima_lectura: new Date().toISOString(), ultimo_error: null });
      nuevasTotal += filas.length;
      informe.push({ fuente: f.nombre, leidas: items.length, nuevas: filas.length, descartadas });
    } catch (e) {
      const msg = (e as Error).message.slice(0, 300);
      await rest.actualizar('fuentes_noticias', `id=eq.${f.id}`, { ultima_lectura: new Date().toISOString(), ultimo_error: msg }).catch(() => {});
      informe.push({ fuente: f.nombre, error: msg });
    }
  }
  return respuesta({ ok: true, nuevas: nuevasTotal, fuentes: informe });
}

// ---------- /functions/v1/cargar-ofertas (cuando llega un boletín nuevo) ----------

export async function manejarCargaOfertas(req: Request, env: LeerEnv) {
  if (!autorizado(req, env)) return respuesta({ error: 'no_autorizado' }, 401);
  if (req.method !== 'POST') return respuesta({ error: 'usa POST con {"items": [{n, d, t, f, u}]}' }, 405);
  const b = base(env);
  const cuerpo = (await req.json().catch(() => null)) as { items?: OfertaRaw[] } | null;
  const items = (cuerpo?.items ?? []).filter((o) => o && typeof o.n === 'string' && typeof o.u === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(String(o.f)));
  if (!items.length) return respuesta({ error: 'sin ofertas válidas: cada una necesita n (nombre), d (descripción), t (tipo), f (cierre AAAA-MM-DD) y u (enlace)' }, 400);
  const filas = [...new Map(items.map((o) => enriquecerOferta({ n: o.n, d: o.d ?? '', t: o.t ?? 'Convocatorias', f: o.f, u: o.u })).map((o) => [o.id, ofertaAFila(o)])).values()];
  const rest = crearClienteRest(b.url, b.llave);
  for (let i = 0; i < filas.length; i += 500) await rest.insertar('ofertas', filas.slice(i, i + 500), { upsert: true, conflicto: 'id' });
  return respuesta({ ok: true, cargadas: filas.length });
}
