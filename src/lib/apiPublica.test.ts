import { describe, expect, it } from 'vitest';
import { generarInteracciones } from '../data/seed';
import { BASE, CACHE_EXITO, crearApi, especificacionOpenApi, peticionDesdeUrl, POR_PAGINA_MAX, type RespuestaApi } from './apiPublica';
import { CONJUNTOS, FECHA_CORTE, FILTROS } from './datosAbiertos';
import { facetar } from './facetas';
import { FACETAS_LISTADO } from './filtrosInteracciones';

const interacciones = generarInteracciones();
const nueva = (extra: Partial<Parameters<typeof crearApi>[0]> = {}) => crearApi({ contexto: () => ({ interacciones }), ...extra });
const api = nueva({ limite: { max: 100_000, ventanaMs: 60_000 } });
const pedir = (url: string, metodo = 'GET', cabeceras: Record<string, string> = {}, ip = '1.1.1.1', a = api): RespuestaApi => a(peticionDesdeUrl(metodo, url, ip, cabeceras));
const cuerpo = (r: RespuestaApi) => JSON.parse(r.cuerpo);
const PROHIBIDOS = /"(historial|usuario|usuarios|correo|email|documento|telefono|clave|token|origen|comentario)"\s*:/i;

describe('API pública: rutas y forma de las respuestas', () => {
  it('el índice lista los conjuntos y enlaza el catálogo y la especificación', () => {
    const r = pedir(BASE);
    expect(r.estado).toBe(200);
    const j = cuerpo(r);
    expect(j.conjuntos.map((c: { id: string }) => c.id)).toEqual(CONJUNTOS.map((c) => c.id));
    expect(j).toMatchObject({ catalogo: `${BASE}/conjuntos`, especificacion: `${BASE}/openapi.json` });
    expect(j.meta).toMatchObject({ version: 'v1', fecha_corte: FECHA_CORTE });
  });
  it('el catálogo describe campos, tipos, filtros, frecuencia y licencia', () => {
    const j = cuerpo(pedir(`${BASE}/conjuntos`));
    expect(j.meta.licencia.nombre).toMatch(/CC BY 4\.0/);
    expect(j.datos).toHaveLength(6);
    for (const c of j.datos) { expect(c.campos.length).toBeGreaterThan(3); expect(c.frecuencia).toBeTruthy(); expect(c.filtros.length).toBeGreaterThan(0); expect(c.formatos).toEqual(['json', 'csv']); }
  });
  it.each(CONJUNTOS.map((c) => [c.id, c] as const))('%s: meta, paginación y datos con los campos declarados', (id, c) => {
    const r = pedir(`${BASE}/${id}?por_pagina=3`);
    expect(r.estado).toBe(200);
    expect(r.cabeceras['Content-Type']).toMatch(/application\/json/);
    const j = cuerpo(r);
    expect(j.meta).toMatchObject({ conjunto: id, version: 'v1', fecha_corte: FECHA_CORTE });
    expect(j.paginacion).toMatchObject({ pagina: 1, por_pagina: 3 });
    expect(j.paginacion.total).toBeGreaterThanOrEqual(j.datos.length);
    expect(j.datos.length).toBeLessThanOrEqual(3);
    for (const f of j.datos) expect(Object.keys(f).sort()).toEqual(c.campos.map((k) => k.nombre).sort());
    expect(Number(r.cabeceras['X-Total-Count'])).toBe(j.paginacion.total);
  });
  it('de solo lectura y sin datos de sesión: ninguna respuesta trae campos reservados o personales', () => {
    for (const c of CONJUNTOS) {
      const r = pedir(`${BASE}/${c.id}?por_pagina=${POR_PAGINA_MAX}`);
      expect(r.cuerpo, c.id).not.toMatch(PROHIBIDOS);
      expect(r.cuerpo, c.id).not.toMatch(/@[a-z0-9-]+\.[a-z]{2,}/i);
    }
    const nombres = new Set(interacciones.flatMap((i) => i.historial.map((h) => h.usuario)).filter(Boolean));
    const salida = pedir(`${BASE}/interacciones?por_pagina=100`).cuerpo;
    for (const n of nombres) expect(salida).not.toContain(n);
  });
});

describe('API pública: paginación', () => {
  const total = interacciones.length;
  it('por defecto 25 por página, con total, páginas y enlaces', () => {
    const j = cuerpo(pedir(`${BASE}/interacciones`));
    expect(j.datos).toHaveLength(25);
    expect(j.paginacion).toMatchObject({ pagina: 1, por_pagina: 25, total, paginas: Math.ceil(total / 25), anterior: null });
    expect(j.paginacion.siguiente).toContain('pagina=2');
  });
  it('recorre las páginas sin repetir ni saltarse filas', () => {
    const vistos = new Set<string>();
    let url: string | null = `${BASE}/entidades?por_pagina=7`;
    let paginas = 0;
    while (url) { const j = cuerpo(pedir(url)); j.datos.forEach((f: { id: string }) => vistos.add(f.id)); url = j.paginacion.siguiente; paginas++; }
    expect(vistos.size).toBe(cuerpo(pedir(`${BASE}/entidades`)).paginacion.total);
    expect(paginas).toBe(Math.ceil(vistos.size / 7));
  });
  it('pasada la última página devuelve una lista vacía con el total correcto', () => {
    const j = cuerpo(pedir(`${BASE}/entidades?pagina=999&por_pagina=10`));
    expect(j.datos).toEqual([]);
    expect(j.paginacion.total).toBeGreaterThan(0);
    expect(j.paginacion.siguiente).toBeNull();
  });
  it.each(['pagina=0', 'pagina=-1', 'pagina=abc', 'pagina=1.5', 'por_pagina=0', 'por_pagina=x', `por_pagina=${POR_PAGINA_MAX + 1}`])('%s → 400 con mensaje claro', (q) => {
    const r = pedir(`${BASE}/interacciones?${q}`);
    expect(r.estado).toBe(400);
    expect(cuerpo(r).error.codigo).toBe('valor_invalido');
    expect(cuerpo(r).error.mensaje.length).toBeGreaterThan(10);
  });
  it('el máximo por página es 100', () => {
    expect(cuerpo(pedir(`${BASE}/interacciones?por_pagina=100`)).datos).toHaveLength(100);
  });
});

describe('API pública: filtros iguales a los de la interfaz', () => {
  const total = (q: string) => cuerpo(pedir(`${BASE}/interacciones?${q}`)).paginacion.total as number;
  const enInterfaz = (sel: Record<string, string[]>) => facetar(interacciones, FACETAS_LISTADO, sel).resultado.length;
  it('año, región, país, sector, entidad, estado y flujo coinciden con la interfaz', () => {
    expect(total('anio=2025')).toBe(enInterfaz({ anio: ['2025'] }));
    expect(total('region=Asia')).toBe(enInterfaz({ region: ['Asia y Pacífico'] }));
    expect(total('pais=Jap%C3%B3n')).toBe(enInterfaz({ pais: ['392'] }));
    expect(total('sector=Movilidad')).toBe(enInterfaz({ sector: ['Movilidad'] }));
    expect(total('entidad=CDRI')).toBe(enInterfaz({ entidad: ['EN-01'] }));
    expect(total('estado=Vigente')).toBe(enInterfaz({ estado: ['Vigente'] }));
    expect(total('flujo=APROBADA')).toBe(enInterfaz({ flujo: ['APROBADA'] }));
  });
  it('el ejemplo de la documentación: año 2025, región Asia y sector Educación', () => {
    expect(total('anio=2025&region=Asia&sector=Educaci%C3%B3n')).toBe(enInterfaz({ anio: ['2025'], region: ['Asia y Pacífico'], sector: ['Educación'] }));
    const j = cuerpo(pedir(`${BASE}/interacciones?anio=2025&region=Asia&sector=Educaci%C3%B3n&por_pagina=100`));
    for (const f of j.datos) { expect(f.anio).toBe(2025); expect(f.regiones).toContain('Asia y Pacífico'); expect(f.sector).toBe('Educación'); }
  });
  it('los filtros también valen para instrumentos, aliados, entidades, índices y oportunidades', () => {
    expect(cuerpo(pedir(`${BASE}/instrumentos?anio=2025&flujo=APROBADA`)).datos.every((f: { anio: number; estado_flujo: string }) => f.anio === 2025 && f.estado_flujo === 'Aprobada')).toBe(true);
    expect(cuerpo(pedir(`${BASE}/aliados?region=Europa&por_pagina=100`)).datos.every((f: { region: string }) => f.region === 'Europa')).toBe(true);
    expect(cuerpo(pedir(`${BASE}/entidades?sector=Movilidad`)).datos.every((f: { sector: string }) => f.sector === 'Movilidad')).toBe(true);
    expect(cuerpo(pedir(`${BASE}/oportunidades?estado=Abierta&por_pagina=100`)).datos.every((f: { estado: string }) => f.estado === 'Abierta')).toBe(true);
    expect(cuerpo(pedir(`${BASE}/indices?sector=Movilidad`)).paginacion.total).toBeGreaterThan(0);
  });
  it('cada filtro que el catálogo anuncia para un conjunto funciona en ese conjunto', () => {
    const ejemplo: Record<string, string> = { anio: '2025', region: 'Europa', pais: 'Espa%C3%B1a', sector: 'Movilidad', entidad: 'CDRI', estado: 'Vigente', flujo: 'APROBADA' };
    for (const c of CONJUNTOS) for (const f of c.filtros) {
      const valor = c.id === 'oportunidades' && f === 'estado' ? 'Abierta' : ejemplo[f];
      expect(pedir(`${BASE}/${c.id}?${f}=${valor}`).estado, `${c.id}?${f}`).toBe(200);
    }
    expect(Object.keys(FILTROS).sort()).toEqual(['anio', 'entidad', 'estado', 'flujo', 'pais', 'region', 'sector']);
  });
  it('un filtro sin resultados devuelve lista vacía, no error', () => {
    const j = cuerpo(pedir(`${BASE}/interacciones?anio=1999`));
    expect(j.datos).toEqual([]);
    expect(j.paginacion.total).toBe(0);
  });
});

describe('API pública: errores claros', () => {
  const err = (url: string, estado: number, codigo: string) => { const r = pedir(url); expect(r.estado, url).toBe(estado); const j = cuerpo(r); expect(j.error.codigo, url).toBe(codigo); expect(j.error.mensaje.length).toBeGreaterThan(10); expect(r.cabeceras['Cache-Control']).toBe('no-store'); return j; };
  it('parámetro desconocido (con la lista de los que sí acepta)', () => { expect(err(`${BASE}/interacciones?color=rojo`, 400, 'parametro_desconocido').error.detalle.filtros_de_este_conjunto).toContain('anio'); });
  it('filtro que el conjunto no admite', () => { err(`${BASE}/aliados?anio=2025`, 400, 'filtro_no_soportado'); });
  it.each(['anio=25', 'region=Narnia', 'pais=Narnia', 'entidad=XYZ', 'flujo=inventado', 'anio='])('valor inválido: %s', (q) => { err(`${BASE}/interacciones?${q}`, 400, 'valor_invalido'); });
  it('la región inválida lista las válidas', () => { expect(err(`${BASE}/interacciones?region=Narnia`, 400, 'valor_invalido').error.detalle.regiones_validas).toContain('Asia y Pacífico'); });
  it('formato inválido', () => { err(`${BASE}/interacciones?formato=xml`, 400, 'valor_invalido'); });
  it('conjunto o ruta inexistentes (con la lista de conjuntos)', () => {
    expect(err(`${BASE}/nada`, 404, 'no_encontrado').error.detalle.conjuntos_disponibles).toHaveLength(6);
    err('/otra/ruta', 404, 'no_encontrado');
  });
  it('las rutas sin filtros no aceptan parámetros', () => { err(`${BASE}/conjuntos?x=1`, 400, 'parametro_desconocido'); });
  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('%s → 405: la API es de solo lectura', (m) => {
    const r = pedir(`${BASE}/interacciones`, m);
    expect(r.estado).toBe(405);
    expect(r.cabeceras.Allow).toBe('GET, HEAD, OPTIONS');
    expect(cuerpo(r).error.codigo).toBe('metodo_no_permitido');
  });
  it('OPTIONS responde para CORS y HEAD no trae cuerpo', () => {
    const o = pedir(`${BASE}/interacciones`, 'OPTIONS');
    expect(o.estado).toBe(204);
    expect(o.cabeceras['Access-Control-Allow-Methods']).toBe('GET, HEAD, OPTIONS');
    const h = pedir(`${BASE}/interacciones`, 'HEAD');
    expect(h.estado).toBe(200);
    expect(h.cuerpo).toBe('');
  });
});

describe('API pública: límite de uso, caché y formatos', () => {
  it('limita por IP y avisa con 429, Retry-After y los encabezados X-RateLimit; la ventana se renueva', () => {
    let t = 1_000_000;
    const a = nueva({ ahora: () => t, limite: { max: 3, ventanaMs: 60_000 } });
    const r = [1, 2, 3].map(() => pedir(BASE, 'GET', {}, '9.9.9.9', a));
    expect(r.map((x) => x.estado)).toEqual([200, 200, 200]);
    expect(r.map((x) => x.cabeceras['X-RateLimit-Remaining'])).toEqual(['2', '1', '0']);
    expect(r[0].cabeceras['X-RateLimit-Limit']).toBe('3');
    const bloqueada = pedir(BASE, 'GET', {}, '9.9.9.9', a);
    expect(bloqueada.estado).toBe(429);
    expect(cuerpo(bloqueada).error.codigo).toBe('demasiadas_peticiones');
    expect(Number(bloqueada.cabeceras['Retry-After'])).toBeGreaterThan(0);
    expect(bloqueada.cabeceras['X-RateLimit-Remaining']).toBe('0');
    expect(pedir(BASE, 'GET', {}, '8.8.8.8', a).estado).toBe(200); // otra IP no se ve afectada
    t += 61_000;
    expect(pedir(BASE, 'GET', {}, '9.9.9.9', a).estado).toBe(200);
  });
  it('por defecto permite 60 peticiones por minuto', () => {
    const a = nueva();
    const estados = Array.from({ length: 61 }, () => pedir(BASE, 'GET', {}, '7.7.7.7', a).estado);
    expect(estados.slice(0, 60).every((e) => e === 200)).toBe(true);
    expect(estados[60]).toBe(429);
  });
  it('las respuestas exitosas llevan encabezados de caché y ETag; los errores no se guardan', () => {
    const r = pedir(`${BASE}/entidades`);
    expect(r.cabeceras['Cache-Control']).toBe(CACHE_EXITO);
    expect(r.cabeceras.ETag).toMatch(/^W\/"[0-9a-f]{8}"$/);
    expect(r.cabeceras['Access-Control-Allow-Origin']).toBe('*');
    expect(pedir(`${BASE}/nada`).cabeceras['Cache-Control']).toBe('no-store');
  });
  it('con If-None-Match vigente responde 304 sin cuerpo; si cambia la consulta, el ETag cambia', () => {
    const a = pedir(`${BASE}/entidades`);
    const b = pedir(`${BASE}/entidades`, 'GET', { 'If-None-Match': a.cabeceras.ETag });
    expect(b.estado).toBe(304);
    expect(b.cuerpo).toBe('');
    expect(pedir(`${BASE}/entidades?sector=Movilidad`).cabeceras.ETag).not.toBe(a.cabeceras.ETag);
  });
  it('formato=csv devuelve CSV con encabezado y el total en un encabezado', () => {
    const r = pedir(`${BASE}/aliados?formato=csv&por_pagina=5`);
    expect(r.estado).toBe(200);
    expect(r.cabeceras['Content-Type']).toMatch(/text\/csv/);
    const lineas = r.cuerpo.replace('﻿', '').trim().split('\r\n');
    expect(lineas[0]).toBe('id,nombre,naturaleza,pais,region,interacciones');
    expect(lineas).toHaveLength(6);
    expect(Number(r.cabeceras['X-Total-Count'])).toBeGreaterThan(5);
  });
});

describe('especificación OpenAPI', () => {
  const spec = especificacionOpenApi();
  it('es OpenAPI 3 con una ruta por conjunto, el catálogo y el índice', () => {
    expect(spec.openapi).toMatch(/^3\.0/);
    expect(Object.keys(spec.paths)).toEqual(['/', '/conjuntos', ...CONJUNTOS.map((c) => `/${c.id}`)]);
    expect(spec.info.license.name).toMatch(/CC BY 4\.0/);
  });
  it('los parámetros de cada ruta son sus filtros más la paginación', () => {
    for (const c of CONJUNTOS) {
      const p = ((spec.paths as Record<string, { get: { parameters: { name: string }[] } }>)[`/${c.id}`]).get.parameters.map((x) => x.name);
      expect(p).toEqual([...c.filtros, 'pagina', 'por_pagina', 'formato']);
    }
  });
  it('los esquemas coinciden con los campos de cada conjunto y no incluyen campos reservados', () => {
    const esquemas = spec.components.schemas as Record<string, { properties: Record<string, unknown> }>;
    for (const c of CONJUNTOS) expect(Object.keys(esquemas[c.id.charAt(0).toUpperCase() + c.id.slice(1)].properties)).toEqual(c.campos.map((k) => k.nombre));
    expect(JSON.stringify(spec)).not.toMatch(PROHIBIDOS);
  });
  it('la API la sirve en /api/v1/openapi.json', () => {
    const j = cuerpo(pedir(`${BASE}/openapi.json`));
    expect(j.openapi).toBe(spec.openapi);
    expect(Object.keys(j.paths)).toHaveLength(8);
  });
});
