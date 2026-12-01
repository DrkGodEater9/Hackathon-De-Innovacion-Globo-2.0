// Entradas para las Edge Functions de Supabase (Deno). `npm run supabase:construir` las empaqueta en
// supabase/functions/<funcion>/agente.bundle.js para que Deno no tenga que resolver los imports del frontend.
//
// Variables (Supabase ya inyecta SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en las funciones):
//   GROQ_API_KEY / GEMINI_API_KEY / OPENROUTER_API_KEY …   llaves gratuitas (ver .env.example)
//   CRON_TOKEN             secreto compartido con las tareas programadas (pg_cron)
//   ORIGENES_PERMITIDOS    p. ej. https://usuario.github.io

import type { LeerEnv } from '../config.ts';
import { leerConfig } from '../config.ts';
import { crearLimitador, crearManejador } from '../http.ts';
import type { ItemRecolectado } from '../vigia/clasificar.ts';
import { correrVigia } from '../vigia/correr.ts';
import type { FuenteVigia } from '../../src/data/vigia.ts';
import type { Hallazgo } from '../../src/lib/vigia.ts';
import { PERFILES_INTERES, revisarComentario, type PerfilInteres } from '../../src/lib/interesReglas.ts';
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

// ---------- /functions/v1/vigia (6:00 y 13:00, desde pg_cron) — docs/PLAN-VIGIA.md ----------

interface FilaFuente {
  id: number; nombre: string; categoria: FuenteVigia['categoria']; tipo: FuenteVigia['tipo']; url: string; dominios: string[]; produce: string[];
  aliado_nombre: string | null; idioma: string; activa: boolean; max_por_corrida: number; verificada_por: string | null; verificada_en: string | null;
}

/** Recolector por tipo de fuente. Fase B: RSS/Atom. API JSON, sitemap y listados HTML llegan en la fase C con conectores propios. */
async function recolectar(f: FuenteVigia): Promise<ItemRecolectado[]> {
  if (f.tipo !== 'rss') throw new Error(`Tipo de fuente «${f.tipo}» aún no soportado (fase C)`);
  return leerRss(await traer(f.url)).map((i) => ({ titulo: i.titulo, enlace: i.enlace, texto: i.resumen, fecha: i.fecha }));
}

const AMBITO_DE_TIPO: Record<string, Noticia['ambito']> = { noticia: 'Cooperación', red: 'Ciudades y redes', evento: 'Eventos y producciones', premio: 'Cooperación', oportunidad: 'Cooperación' };
const TIPO_OFERTA_DE: Record<string, string> = { beca: 'Educación y becas', premio: 'Premios', fondo: 'Subvenciones' };

const columnasVigia = (h: Hallazgo, fuenteId: number) => ({
  origen: 'vigia', tipo_hallazgo: h.tipo, subtipo_hallazgo: h.subtipo, pdd_objetivo: h.pdd.objetivo, pdd_programas: h.pdd.programas, pdd_metas: h.pdd.metas,
  organizacion: h.organizacion, es_aliado: h.esAliado, relevancia: h.relevancia, justificacion: h.justificacion, evidencia: h.evidencia ?? null,
  clasificada_con_ia: h.conIA, estado_revision: 'sin_revisar', ...(h.tipo === 'noticia' ? { fuente_vigia_id: fuenteId } : { fuente_id: fuenteId }),
});

export async function manejarVigia(req: Request, env: LeerEnv) {
  if (!autorizado(req, env)) return respuesta({ error: 'no_autorizado' }, 401);
  const b = base(env);
  const rest = crearClienteRest(b.url, b.llave);
  const hoy = b.config.hoy();
  const inicio = new Date().toISOString();
  const filas = await rest.leerTodo<FilaFuente>('fuentes', 'select=*&activa=eq.true&verificada_por=not.is.null');
  const fuentes: FuenteVigia[] = filas.map((f) => ({
    id: f.id, nombre: f.nombre, categoria: f.categoria, tipo: f.tipo, url: f.url, dominios: f.dominios, produce: f.produce,
    aliado: f.aliado_nombre ?? undefined, idioma: f.idioma, activa: f.activa, verificadaPor: f.verificada_por ?? undefined, verificadaEn: f.verificada_en ?? undefined,
  }));
  const hace30 = new Date(Date.parse(hoy) - 30 * 864e5).toISOString().slice(0, 10);
  const [nPrevias, oPrevias] = await Promise.all([
    rest.leerTodo<{ url: string | null; fuente_url: string; titular: string }>('noticias', `select=url,fuente_url,titular&fecha=gte.${hace30}`),
    rest.leerTodo<{ url: string; nombre: string }>('ofertas', `select=url,nombre&creado_en=gte.${hace30}`),
  ]);
  const previos = [...nPrevias.map((n) => ({ url: n.url ?? n.fuente_url, titulo: n.titular })), ...oPrevias.map((o) => ({ url: o.url, titulo: o.nombre }))];
  const porNombre = new Map(fuentes.map((f) => [f.nombre, f]));

  const r = await correrVigia({ fuentes, leer: recolectar, llm: b.llm, previos, hoy, maxIA: Number(env('VIGIA_MAX_IA') ?? 40) });

  // 7. Publicar: noticia → noticias; oportunidad, premio, evento, red → ofertas (empalme sin romper la página ni el chat)
  const noticias: unknown[] = [];
  const ofertas: unknown[] = [];
  for (const h of r.hallazgos) {
    const f = porNombre.get(h.fuente.nombre)!;
    if (h.tipo === 'noticia') {
      const ambito = h.pdd.proyecto ? 'Proyectos de Bogotá' : AMBITO_DE_TIPO[h.tipo];
      const n: Noticia = {
        id: h.id, fecha: h.fecha, hora: '', titular: h.titulo, resumen: h.resumen, ambito, senal: 'seguimiento', paises: [], aliados: h.esAliado ? [h.organizacion] : [],
        proyecto: h.pdd.proyecto ?? undefined, lectura: h.lectura, imagen: IMAGEN_AMBITO[ambito], imagenAlt: `Ilustración de la sección ${ambito}`,
        fuente: { nombre: f.nombre, url: h.url, tipo: 'nota' }, url: h.url, simulada: false,
      };
      noticias.push({ ...noticiaAFila(n), ...columnasVigia(h, f.id) });
    } else {
      const o = enriquecerOferta({ n: h.titulo, d: h.resumen, t: TIPO_OFERTA_DE[h.subtipo] ?? 'Convocatorias', f: h.cierre ?? hoy, u: h.url }, hoy);
      ofertas.push({ ...ofertaAFila(o), id: h.id, cierre: h.cierre, ...columnasVigia(h, f.id) });
    }
  }
  await rest.insertar('noticias', noticias, { upsert: true, conflicto: 'id' });
  await rest.insertar('ofertas', ofertas, { upsert: true, conflicto: 'id' });
  for (const inf of r.informe) {
    const f = porNombre.get(inf.fuente);
    if (f) await rest.actualizar('fuentes', `id=eq.${f.id}`, { ultima_lectura: new Date().toISOString(), ultimo_error: inf.error ?? null }).catch(() => {});
  }
  // 8. Informe de la corrida
  await rest.insertar('vigia_corridas', [{
    inicio, fin: new Date().toISOString(), leidas: r.informe.reduce((s, i) => s + i.leidas, 0), nuevas: r.hallazgos.length, descartadas: r.descartes.length,
    con_ia: r.conIA, sin_ia: r.sinIA, errores: r.informe.filter((i) => i.error), informe: r.descartes.slice(0, 200),
  }]);
  return respuesta({ ok: true, nuevas: r.hallazgos.length, descartadas: r.descartes.length, con_ia: r.conIA, sin_ia: r.sinIA, fuentes: r.informe });
}

// ---------- /functions/v1/interes (pública, sin sesión) — filtro ciudadano ----------

let limitarInteres: ((clave: string, max: number) => boolean) | null = null;

async function sha256(s: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function manejarInteres(req: Request, env: LeerEnv) {
  const origenes = (env('ORIGENES_PERMITIDOS') ?? '*').split(',').map((s) => s.trim()).filter(Boolean);
  const origen = req.headers.get('origin');
  const h = {
    'Access-Control-Allow-Origin': !origenes.length || origenes.includes('*') ? '*' : origen && origenes.includes(origen) ? origen : origenes[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, apikey, x-client-info, Authorization', Vary: 'Origin',
    'Content-Type': 'application/json; charset=utf-8',
  };
  const json = (c: unknown, e: number) => new Response(JSON.stringify(c), { status: e, headers: h });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (req.method !== 'POST') return json({ error: 'usa POST' }, 405);
  const sal = env('INTERES_SAL');
  if (!sal) return json({ error: 'falta INTERES_SAL' }, 503);
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || req.headers.get('cf-connecting-ip') || 'desconocida';
  limitarInteres ??= crearLimitador(60 * 60_000);
  if (!limitarInteres(ip, Number(env('INTERES_LIMITE_HORA') ?? 30))) return json({ error: 'demasiadas_solicitudes' }, 429);

  const c = (await req.json().catch(() => null)) as { tipo?: string; id?: string; perfil?: string; comentario?: string } | null;
  if (!c || (c.tipo !== 'noticia' && c.tipo !== 'oferta') || typeof c.id !== 'string' || !/^[A-Za-z0-9-]{3,40}$/.test(c.id)) return json({ error: 'datos_invalidos' }, 400);
  const perfil = c.perfil && c.perfil in PERFILES_INTERES ? (c.perfil as PerfilInteres) : undefined;
  const problema = revisarComentario(c.comentario);
  if (problema) return json({ error: 'comentario_rechazado', motivo: problema }, 422);
  const dia = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);
  const huella = await sha256(`${sal}|${dia}|${ip}`);
  const b = base(env);
  const repo = crearRepositorioSupabase(b.url, b.llave);
  const nuevo = await repo.registrarInteres!({ clave: c.id, tipo: c.tipo, perfil, comentario: c.comentario?.trim() || undefined, huella });
  return json(nuevo ? { ok: true } : { ok: false, motivo: 'ya_registrado_hoy' }, nuevo ? 201 : 200);
}
