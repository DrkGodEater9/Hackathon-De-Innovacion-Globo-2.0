// API pública de solo lectura de GLOBO (/api/v1). Es una función pura: recibe una petición y devuelve una respuesta, así la usan igual el
// servidor de desarrollo (Vite), una función de Vercel y las pruebas. Solo datos NO reservados (los conjuntos de datosAbiertos.ts),
// sin escritura y sin datos de sesión.

import {
  aCsvAbierto, CONJUNTOS, conjuntoPorId, crearFiltro, ErrorFiltro, FECHA_CORTE, FILTROS, LICENCIA, VERSION_API, type Conjunto, type Contexto, type Fila,
} from './datosAbiertos';

export interface PeticionApi { metodo: string; ruta: string; consulta: Record<string, string>; ip: string; cabeceras: Record<string, string> }
export interface RespuestaApi { estado: number; cabeceras: Record<string, string>; cuerpo: string }
export interface OpcionesApi {
  contexto: () => Contexto;
  ahora?: () => number;
  /** Peticiones permitidas por ventana y por IP (por defecto 60 por minuto). */
  limite?: { max: number; ventanaMs: number };
}

export const BASE = `/api/${VERSION_API}`;
export const POR_PAGINA_DEFECTO = 25;
export const POR_PAGINA_MAX = 100;
export const LIMITE_DEFECTO = { max: 60, ventanaMs: 60_000 };
export const CACHE_EXITO = 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400';
const PARAMETROS_PAGINA = ['pagina', 'por_pagina', 'formato'];

/** Separa «/api/v1/interacciones?anio=2025» en ruta y consulta. */
export function peticionDesdeUrl(metodo: string, url: string, ip: string, cabeceras: Record<string, string | string[] | undefined> = {}): PeticionApi {
  const u = new URL(url, 'http://localhost');
  const consulta: Record<string, string> = {};
  u.searchParams.forEach((v, k) => { consulta[k] = v; });
  const limpias: Record<string, string> = {};
  for (const [k, v] of Object.entries(cabeceras)) if (v !== undefined) limpias[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : v;
  return { metodo: metodo.toUpperCase(), ruta: u.pathname.replace(/\/+$/, '') || '/', consulta, ip, cabeceras: limpias };
}

function hash(texto: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, '0');
}
const json = (o: unknown) => JSON.stringify(o);
const meta = (c?: Conjunto) => ({ ...(c ? { conjunto: c.id } : {}), version: VERSION_API, fecha_corte: FECHA_CORTE, licencia: { nombre: LICENCIA.nombre, url: LICENCIA.url } });

export function crearApi(opciones: OpcionesApi) {
  const ahora = opciones.ahora ?? Date.now;
  const limite = opciones.limite ?? LIMITE_DEFECTO;
  const contadores = new Map<string, { n: number; reinicia: number }>();

  function usar(ip: string) {
    const t = ahora();
    if (contadores.size > 5000) for (const [k, v] of contadores) if (v.reinicia <= t) contadores.delete(k);
    let c = contadores.get(ip);
    if (!c || c.reinicia <= t) { c = { n: 0, reinicia: t + limite.ventanaMs }; contadores.set(ip, c); }
    c.n++;
    return { permitido: c.n <= limite.max, restantes: Math.max(0, limite.max - c.n), reinicia: Math.ceil(c.reinicia / 1000), esperaS: Math.max(1, Math.ceil((c.reinicia - t) / 1000)) };
  }

  const baseCabeceras = (): Record<string, string> => ({ 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff', 'Content-Type': 'application/json; charset=utf-8' });

  const error = (estado: number, codigo: string, mensaje: string, detalle?: unknown, extra: Record<string, string> = {}): RespuestaApi => ({
    estado, cabeceras: { ...baseCabeceras(), 'Cache-Control': 'no-store', ...extra },
    cuerpo: json({ error: { codigo, mensaje, ...(detalle !== undefined ? { detalle } : {}) }, ayuda: 'Documentación en /#/datos-abiertos' }),
  });

  return function manejar(p: PeticionApi): RespuestaApi {
    const metodo = p.metodo.toUpperCase();
    if (metodo === 'OPTIONS') return { estado: 204, cabeceras: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS', 'Access-Control-Allow-Headers': 'If-None-Match', 'Access-Control-Max-Age': '86400', Allow: 'GET, HEAD, OPTIONS' }, cuerpo: '' };
    if (metodo !== 'GET' && metodo !== 'HEAD') return error(405, 'metodo_no_permitido', 'Esta API es de solo lectura: usa GET.', { permitidos: ['GET', 'HEAD', 'OPTIONS'] }, { Allow: 'GET, HEAD, OPTIONS' });

    const uso = usar(p.ip);
    const limites = { 'X-RateLimit-Limit': String(limite.max), 'X-RateLimit-Remaining': String(uso.restantes), 'X-RateLimit-Reset': String(uso.reinicia) };
    const conLimites = (r: RespuestaApi): RespuestaApi => ({ ...r, cabeceras: { ...r.cabeceras, ...limites } });
    if (!uso.permitido) return conLimites(error(429, 'demasiadas_peticiones', `Superaste el límite de ${limite.max} peticiones por minuto. Espera ${uso.esperaS} s e inténtalo de nuevo.`, { reintentar_en_segundos: uso.esperaS }, { 'Retry-After': String(uso.esperaS) }));

    const exito = (cuerpo: string, tipo = 'application/json; charset=utf-8', extra: Record<string, string> = {}): RespuestaApi => {
      const etag = `W/"${hash(cuerpo)}"`;
      const cab = { ...baseCabeceras(), 'Content-Type': tipo, 'Cache-Control': CACHE_EXITO, ETag: etag, ...extra };
      if (p.cabeceras['if-none-match'] === etag) return conLimites({ estado: 304, cabeceras: cab, cuerpo: '' });
      return conLimites({ estado: 200, cabeceras: cab, cuerpo: metodo === 'HEAD' ? '' : cuerpo });
    };

    if (p.ruta !== BASE && !p.ruta.startsWith(`${BASE}/`)) return conLimites(error(404, 'no_encontrado', `La ruta ${p.ruta} no existe. La API vive en ${BASE}.`));
    const resto = p.ruta.slice(BASE.length).replace(/^\//, '');
    const params = Object.keys(p.consulta);

    if (resto === '' || resto === 'conjuntos' || resto === 'openapi.json') {
      if (params.length) return conLimites(error(400, 'parametro_desconocido', `Esta ruta no recibe parámetros; recibí «${params[0]}».`));
      if (resto === 'openapi.json') return exito(json(especificacionOpenApi()));
      const lista = CONJUNTOS.map((c) => ({ id: c.id, nombre: c.nombre, descripcion: c.descripcion, frecuencia: c.frecuencia, filtros: c.filtros, campos: c.campos, excluidos: c.excluidos, url: `${BASE}/${c.id}`, formatos: ['json', 'csv'] }));
      if (resto === 'conjuntos') return exito(json({ meta: meta(), datos: lista }));
      return exito(json({ nombre: 'API pública de GLOBO (solo lectura)', meta: meta(), conjuntos: lista.map(({ id, nombre, url }) => ({ id, nombre, url })), catalogo: `${BASE}/conjuntos`, especificacion: `${BASE}/openapi.json`, documentacion: '/#/datos-abiertos', limite: `${limite.max} peticiones por minuto por IP` }));
    }

    const c = conjuntoPorId.get(resto);
    if (!c) return conLimites(error(404, 'no_encontrado', `No existe el conjunto «${resto}».`, { conjuntos_disponibles: CONJUNTOS.map((x) => x.id) }));

    const filtros: Record<string, string> = {};
    let pagina = 1, porPagina = POR_PAGINA_DEFECTO, formato: 'json' | 'csv' = 'json';
    for (const [k, v] of Object.entries(p.consulta)) {
      if (!PARAMETROS_PAGINA.includes(k)) { filtros[k] = v; continue; }
      if (k === 'formato') { if (v !== 'json' && v !== 'csv') return conLimites(error(400, 'valor_invalido', '«formato» debe ser json o csv.')); formato = v; }
      else {
        const n = Number(v);
        if (!/^\d+$/.test(v) || n < 1) return conLimites(error(400, 'valor_invalido', `«${k}» debe ser un número entero positivo.`));
        if (k === 'por_pagina') { if (n > POR_PAGINA_MAX) return conLimites(error(400, 'valor_invalido', `«por_pagina» no puede pasar de ${POR_PAGINA_MAX}.`, { maximo: POR_PAGINA_MAX })); porPagina = n; } else pagina = n;
      }
    }

    let filas: Fila[];
    try { filas = c.filas(opciones.contexto()).filter(crearFiltro(c, filtros)); }
    catch (e) {
      if (e instanceof ErrorFiltro) return conLimites(error(400, e.codigo, e.message, e.detalle));
      throw e;
    }
    const total = filas.length;
    const paginas = Math.max(1, Math.ceil(total / porPagina));
    const datos = filas.slice((pagina - 1) * porPagina, pagina * porPagina);
    const enlace = (n: number) => `${BASE}/${c.id}?${new URLSearchParams({ ...p.consulta, pagina: String(n), por_pagina: String(porPagina) }).toString()}`;

    if (formato === 'csv') return exito(aCsvAbierto(c, datos), 'text/csv; charset=utf-8', { 'Content-Disposition': `inline; filename="${c.id}.csv"`, 'X-Total-Count': String(total) });
    return exito(json({
      meta: meta(c),
      paginacion: { pagina, por_pagina: porPagina, total, paginas, anterior: pagina > 1 ? enlace(pagina - 1) : null, siguiente: pagina < paginas ? enlace(pagina + 1) : null },
      datos,
    }), undefined, { 'X-Total-Count': String(total) });
  };
}

// ---------- Especificación OpenAPI ----------

const tipoOpenApi = (t: string) => (t === 'numero' ? { type: 'number', nullable: true } : t === 'fecha' ? { type: 'string', format: 'date' } : { type: 'string', nullable: true });

export function especificacionOpenApi(servidor = BASE) {
  const errorRef = { $ref: '#/components/schemas/Error' };
  const respuestaError = (descripcion: string) => ({ description: descripcion, content: { 'application/json': { schema: errorRef } } });
  const paginacion = [
    { name: 'pagina', in: 'query', schema: { type: 'integer', minimum: 1, default: 1 }, description: 'Número de página.' },
    { name: 'por_pagina', in: 'query', schema: { type: 'integer', minimum: 1, maximum: POR_PAGINA_MAX, default: POR_PAGINA_DEFECTO }, description: `Filas por página (máximo ${POR_PAGINA_MAX}).` },
    { name: 'formato', in: 'query', schema: { type: 'string', enum: ['json', 'csv'], default: 'json' }, description: 'Formato de la respuesta.' },
  ];
  const paths: Record<string, unknown> = {
    '/': { get: { summary: 'Índice de la API', operationId: 'indice', responses: { 200: { description: 'Conjuntos disponibles y enlaces.' }, 429: respuestaError('Demasiadas peticiones.') } } },
    '/conjuntos': { get: { summary: 'Catálogo de conjuntos de datos', description: 'Descripción, campos y tipos, filtros, frecuencia y licencia de cada conjunto.', operationId: 'catalogo', responses: { 200: { description: 'Catálogo.' }, 429: respuestaError('Demasiadas peticiones.') } } },
  };
  const schemas: Record<string, unknown> = {
    Error: { type: 'object', required: ['error'], properties: { error: { type: 'object', required: ['codigo', 'mensaje'], properties: { codigo: { type: 'string', example: 'valor_invalido' }, mensaje: { type: 'string' }, detalle: {} } }, ayuda: { type: 'string' } } },
    Paginacion: { type: 'object', properties: { pagina: { type: 'integer' }, por_pagina: { type: 'integer' }, total: { type: 'integer' }, paginas: { type: 'integer' }, anterior: { type: 'string', nullable: true }, siguiente: { type: 'string', nullable: true } } },
  };
  for (const c of CONJUNTOS) {
    const nombre = c.id.charAt(0).toUpperCase() + c.id.slice(1);
    schemas[nombre] = { type: 'object', description: c.nombre, properties: Object.fromEntries(c.campos.map((k) => [k.nombre, { ...tipoOpenApi(k.tipo), description: k.descripcion }])) };
    paths[`/${c.id}`] = {
      get: {
        summary: c.nombre, description: `${c.descripcion} Frecuencia de actualización: ${c.frecuencia}.`, operationId: `conjunto_${c.id}`,
        parameters: [...c.filtros.map((f) => ({ name: f, in: 'query', required: false, schema: { type: 'string' }, description: FILTROS[f] })), ...paginacion],
        responses: {
          200: { description: 'Página de resultados.', headers: { ETag: { schema: { type: 'string' } }, 'Cache-Control': { schema: { type: 'string' } }, 'X-Total-Count': { schema: { type: 'integer' } }, 'X-RateLimit-Remaining': { schema: { type: 'integer' } } }, content: { 'application/json': { schema: { type: 'object', properties: { meta: { type: 'object' }, paginacion: { $ref: '#/components/schemas/Paginacion' }, datos: { type: 'array', items: { $ref: `#/components/schemas/${nombre}` } } } } }, 'text/csv': { schema: { type: 'string' } } } },
          304: { description: 'Sin cambios (el ETag enviado en If-None-Match sigue vigente).' }, 400: respuestaError('Filtro o parámetro inválido.'), 404: respuestaError('Conjunto inexistente.'), 429: respuestaError('Demasiadas peticiones.'),
        },
      },
    };
  }
  return {
    openapi: '3.0.3',
    info: { title: 'API pública de GLOBO (solo lectura)', version: VERSION_API, description: 'Datos abiertos no reservados del Sistema de Información Bogotá Global. Datos sintéticos en este prototipo.', license: { name: LICENCIA.nombre, url: LICENCIA.url } },
    servers: [{ url: servidor }],
    paths, components: { schemas },
  };
}
