// Herramientas del agente Interacciones. Son públicas la consulta de cifras, la búsqueda y el detalle de interacciones (igual que la
// página /interacciones; sin sesión el historial muestra rol y entidad, nunca el nombre de la persona). Siguen siendo de sesión el perfil
// de un aliado y los posibles duplicados.

import {
  aliadoPorId, entidadPorId, ESTADOS, FLUJO, nombrePais, paisPorIso, SECTORES, TIPOLOGIA, TIPOS_ACCION, TIPOS_COLABORACION, type EstadoFlujo,
} from '../../src/data/catalogos.ts';
import type { EventoHistorial, Interaccion } from '../../src/data/types.ts';
import type { Tarjeta } from '../../src/lib/chatTipos.ts';
import { F } from '../../src/lib/filtrosInteracciones.ts';
import { REGIONES, REGION_MULTILATERAL, resolverRegiones } from '../../src/lib/regiones.ts';
import { countBy, norm } from '../../src/lib/format.ts';
import { NIVELES, evaluarAliado } from '../../src/lib/relacionamiento.ts';
import { paisesDe } from '../../src/lib/stats.ts';
import { actorPublico } from '../../src/lib/trazabilidad.ts';
import {
  consulta, elegir, entero, lista, puntaje, recortar, resolverAliados, resolverEntidades, resolverPaises, resolverSectores, texto,
} from '../util.ts';
import { conFecha, tarjetaOferta } from './oportunidades.ts';
import { tarjetaNoticia } from './noticias.ts';
import { listaDe, objeto, type CtxHerramienta, type Herramienta } from './tipos.ts';

// ---------- Filtros comunes ----------

export const PARAMETROS_FILTRO = {
  pais: listaDe('Países del aliado, por nombre. Usa "multilateral" para organismos sin país.'),
  region: listaDe('Región del aliado (Asia → "Asia y Pacífico"; Latinoamérica → "América Latina y el Caribe"; Europa; América del Norte; Medio Oriente y África; Multilateral).', [...REGIONES]),
  sector: listaDe('Sector distrital.', SECTORES),
  anio: listaDe('Años de registro (AAAA).'),
  aliado: listaDe('Aliados por nombre o sigla (BID, JICA, C40…).'),
  entidad: listaDe('Entidades distritales por sigla o nombre.'),
  categoria: listaDe('Categoría de la tipología.', TIPOS_ACCION),
  tipo: listaDe('Tipo de interacción.', TIPOS_COLABORACION),
  estado: listaDe('Estado de ejecución.', ESTADOS),
  flujo: listaDe('Estado del flujo de aprobación.', Object.values(FLUJO)),
  texto: { type: 'string', description: 'Palabras clave en el nombre o la descripción.' },
};

export function seleccionDesde(a: Record<string, unknown>) {
  const sel: Record<string, string[]> = {};
  const etiquetas: string[] = [];
  const noReconocidos: string[] = [];
  const poner = (k: string, vs: string[], et: (v: string) => string) => { if (vs.length) { sel[k] = vs; vs.forEach((v) => etiquetas.push(et(v))); } };

  const paises = resolverPaises(a.pais);
  poner('pais', paises, (v) => (v === 'MULTI' ? 'Organismos multilaterales' : nombrePais(v)));
  lista(a.pais).filter((p) => !resolverPaises([p]).length).forEach((p) => noReconocidos.push(`país "${p}"`));
  poner('region', resolverRegiones(a.region), (v) => `Región ${v}`);
  lista(a.region).filter((r) => !resolverRegiones([r]).length).forEach((r) => noReconocidos.push(`región "${r}"`));
  poner('sector', resolverSectores(a.sector), (v) => `Sector ${v}`);
  poner('anio', lista(a.anio).filter((x) => /^20\d\d$/.test(x)), (v) => `Año ${v}`);
  const aliados = resolverAliados(a.aliado);
  poner('aliado', aliados.map((x) => x.id), (v) => aliadoPorId.get(v)?.nombre ?? v);
  lista(a.aliado).filter((x) => !resolverAliados([x]).length).forEach((x) => noReconocidos.push(`aliado "${x}" (no está en el catálogo de aliados)`));
  poner('entidad', resolverEntidades(a.entidad).map((e) => e.id), (v) => entidadPorId.get(v)?.nombre ?? v);
  poner('cat', elegir(a.categoria, TIPOS_ACCION), (v) => v);
  poner('tipo', elegir(a.tipo, TIPOS_COLABORACION), (v) => v);
  poner('estado', elegir(a.estado, ESTADOS), (v) => v);
  const flujos = elegir(a.flujo, Object.values(FLUJO)).map((l) => (Object.keys(FLUJO) as EstadoFlujo[]).find((k) => FLUJO[k] === l)!);
  poner('flujo', flujos, (v) => FLUJO[v as EstadoFlujo]);
  return { sel, etiquetas, noReconocidos, texto: texto(a.texto) };
}

export function filtrar(its: Interaccion[], sel: Record<string, string[]>, q?: string) {
  const claves = Object.keys(sel).filter((k) => F[k]);
  return its.filter((i) => {
    for (const k of claves) {
      const v = F[k].get(i);
      const vs = v == null ? [] : Array.isArray(v) ? v : [v];
      if (!vs.some((x) => sel[k].includes(x))) return false;
    }
    return !q || puntaje(q, `${i.nombre} ${i.descripcion}`) >= 0.5;
  });
}

const top = (pares: [string, number][], n = 5) => pares.slice(0, n).map(([k, v]) => ({ nombre: k, interacciones: v }));
const nombreAliado = (id: string) => aliadoPorId.get(id)?.nombre ?? id;

export const tarjetaInteraccion = (i: Interaccion): Tarjeta => ({
  tipo: 'interaccion', id: i.id, nombre: i.nombre, flujo: FLUJO[i.flujo], estado: i.estado,
  entidad: entidadPorId.get(i.entidadId)?.sigla ?? i.entidadId, aliados: i.aliados.map((a) => nombreAliado(a.aliadoId)),
  enlace: `/interacciones/${i.id}`,
});

export async function buscarInteraccion(id: string | undefined, ctx: CtxHerramienta) {
  if (!id) return undefined;
  const its = await ctx.repo.interacciones();
  return its.find((i) => i.id === id) ?? (ctx.interaccionContexto?.id === id ? ctx.interaccionContexto : undefined);
}
export const idDesdeContexto = (a: Record<string, unknown>, ctx: CtxHerramienta) =>
  texto(a.id) ?? (ctx.contexto.entidad?.tipo === 'interaccion' ? ctx.contexto.entidad.id : undefined);

// ---------- Herramientas ----------

export const cifrasInteracciones: Herramienta = {
  nombre: 'cifras_interacciones',
  acceso: 'publico',
  descripcion: 'Cifras agregadas de las interacciones internacionales de Bogotá registradas en GLOBO (cuántas hay, aliados, tipos, países y entidades principales), con filtros opcionales.',
  parametros: objeto(PARAMETROS_FILTRO),
  async ejecutar(a, ctx) {
    const { sel, etiquetas, noReconocidos, texto: q } = seleccionDesde(a);
    const r = filtrar(await ctx.repo.interacciones(), sel, q);
    // Con una región pedida, aliados y países cuentan solo a los de esa región (si no, saldrían aliados de otras regiones).
    const regionDe = (aliadoId: string) => { const p = aliadoPorId.get(aliadoId)?.pais; return p ? paisPorIso.get(p)?.region ?? '—' : REGION_MULTILATERAL; };
    const aliadosDe = (i: Interaccion) => (sel.region ? i.aliados.filter((x) => sel.region.includes(regionDe(x.aliadoId))) : i.aliados);
    const paisesDeRegion = (i: Interaccion) => (sel.region ? [...new Set(aliadosDe(i).map((x) => aliadoPorId.get(x.aliadoId)?.pais ?? 'MULTI'))] : paisesDe(i));
    const enlaces = [{ label: 'Ver en el resumen', to: `/${consulta(sel)}` }];
    enlaces.push({ label: 'Ver el listado', to: `/interacciones${consulta(sel)}` });
    const pais = sel.pais?.find((p) => p !== 'MULTI');
    if (pais) enlaces.push({ label: `Ficha de ${nombrePais(pais)}`, to: `/pais/${pais}` });
    return {
      datos: {
        filtros_aplicados: etiquetas,
        no_reconocidos: noReconocidos.length ? noReconocidos : undefined,
        total: r.length,
        vigentes: r.filter((i) => i.estado === 'Vigente').length,
        por_estado_de_flujo: Object.fromEntries(countBy(r, (i) => FLUJO[i.flujo])),
        por_anio: Object.fromEntries(countBy(r, (i) => i.fechaRegistro.slice(0, 4)).sort((x, y) => x[0].localeCompare(y[0]))),
        aliados_principales: top(countBy(r, (i) => aliadosDe(i).map((x) => nombreAliado(x.aliadoId)))),
        tipos_principales: top(countBy(r, (i) => i.tipoColaboracion)),
        paises_principales: top(countBy(r, (i) => paisesDeRegion(i).map((p) => nombrePais(p)))),
        entidades_principales: top(countBy(r, (i) => entidadPorId.get(i.entidadId)?.nombre ?? '—')),
        fuente: 'GLOBO (datos sintéticos del prototipo)',
      },
      enlaces,
    };
  },
};

export const buscarInteracciones: Herramienta = {
  nombre: 'buscar_interacciones',
  acceso: 'publico',
  descripcion: 'Lista interacciones individuales (las más recientes primero) con filtros. Devuelve id, nombre, entidad, aliados y estados.',
  parametros: objeto({ ...PARAMETROS_FILTRO, limite: { type: 'integer', minimum: 1, maximum: 8 } }),
  async ejecutar(a, ctx) {
    const { sel, etiquetas, noReconocidos, texto: q } = seleccionDesde(a);
    const r = filtrar(await ctx.repo.interacciones(), sel, q).sort((x, y) => y.fechaRegistro.localeCompare(x.fechaRegistro));
    const muestra = r.slice(0, entero(a.limite, 5, 1, 8));
    return {
      datos: {
        filtros_aplicados: etiquetas, no_reconocidos: noReconocidos.length ? noReconocidos : undefined, total: r.length,
        resultados: muestra.map((i) => ({
          id: i.id, nombre: i.nombre, entidad: entidadPorId.get(i.entidadId)?.sigla, aliados: i.aliados.map((x) => nombreAliado(x.aliadoId)),
          tipo: i.tipoColaboracion, estado: i.estado, flujo: FLUJO[i.flujo], registro: i.fechaRegistro,
        })),
      },
      tarjetas: muestra.map(tarjetaInteraccion),
      enlaces: [{ label: 'Ver el listado', to: `/interacciones${consulta(sel)}` }],
    };
  },
};

const SIGUIENTE_PASO: Record<EstadoFlujo, string> = {
  BORRADOR: 'La entidad debe completarla y enviarla a revisión de la Consejería (CDRI).',
  DEVUELTA: 'La entidad debe atender las observaciones y volver a enviarla a revisión.',
  REVISION_CDRI: 'La Consejería (CDRI) debe validarla o devolverla con observaciones.',
  REVISION_ADMIN: 'El administrador debe aprobarla o devolverla con observaciones.',
  APROBADA: 'Está aprobada: no tiene pasos pendientes en el flujo.',
};

export function detalleInteraccion(i: Interaccion, sesion = true) {
  /** Con sesión se ve quién hizo cada cambio; sin sesión, solo su rol y su entidad (Ley 1581: no se publican nombres de personas). */
  const visible = (h: EventoHistorial, completo = false) => {
    const fecha = h.fecha.slice(0, 16).replace('T', ' ');
    if (sesion) return completo ? h : { fecha, usuario: h.usuario, accion: h.accion, comentario: h.comentario };
    const a = actorPublico(h, i);
    return { fecha, actor: a.entidad ? `${a.rol} · ${a.entidad}` : a.rol, accion: h.accion, comentario: h.comentario };
  };
  const ent = entidadPorId.get(i.entidadId);
  const vacios = ([
    ['descripción', i.descripcion], ['fecha de fin', i.fechaFin], ['objetivo del Plan de Desarrollo', i.objetivoPDD], ['programa', i.programa],
    ['política pública', i.politica], ['ODS', i.ods], ['avance', i.avance],
  ] as [string, string][]).filter(([, v]) => !v?.trim()).map(([k]) => k);
  const devoluciones = i.historial.filter((h) => /devolv/i.test(h.accion) && h.comentario);
  return {
    id: i.id, nombre: i.nombre, descripcion: recortar(i.descripcion ?? '', 600), categoria: i.tipoAccion, tipo: i.tipoColaboracion,
    entidad: ent ? `${ent.nombre} (${ent.sigla})` : i.entidadId, sector: ent?.sector,
    entidades_secundarias: i.entidadesSecundarias.map((e) => entidadPorId.get(e)?.sigla ?? e),
    aliados: i.aliados.map((x) => {
      const al = aliadoPorId.get(x.aliadoId);
      return { nombre: al?.nombre ?? x.aliadoId, pais: nombrePais(al?.pais ?? null), naturaleza: al?.naturaleza, aporte_no_monetario: x.aporteNoMonetario || undefined, valor: x.valor || undefined, moneda: x.valor ? x.moneda : undefined };
    }),
    instrumento: i.tipoInstrumento, formalizacion: i.formalizacion, estado_ejecucion: i.estado,
    fechas: { registro: i.fechaRegistro, inicio: i.fechaInicio, fin: i.fechaFin },
    plan_de_desarrollo: { objetivo: i.objetivoPDD, programa: i.programa }, politica: i.politica, ods: i.ods, avance: recortar(i.avance ?? '', 300),
    acompanamiento_cdri: i.acompanamientoCDRI, flujo: FLUJO[i.flujo], siguiente_paso: SIGUIENTE_PASO[i.flujo],
    campos_vacios: vacios.length ? vacios : undefined,
    ultima_devolucion: devoluciones.length ? visible(devoluciones[devoluciones.length - 1], true) : undefined,
    historial: i.historial.slice(-8).map((h) => visible(h)),
  };
}

export const obtenerInteraccion: Herramienta = {
  nombre: 'obtener_interaccion',
  acceso: 'publico',
  descripcion: 'Detalle completo de UNA interacción: aliados, estado, flujo de aprobación, siguiente paso, campos vacíos e historial de cambios (sin sesión, el historial indica el rol y la entidad, no el nombre de la persona). Si la persona está viendo una interacción y no das id, usa esa.',
  parametros: objeto({ id: { type: 'string', description: 'Id AAAA-NNNN. Opcional si la persona está en la página de la interacción.' } }),
  async ejecutar(a, ctx) {
    const id = idDesdeContexto(a, ctx);
    const i = await buscarInteraccion(id, ctx);
    if (!i) return { datos: { error: id ? `No encontré la interacción ${id}.` : 'No sé de qué interacción se trata: pide el id o que la abra.' } };
    return { datos: detalleInteraccion(i, ctx.sesion), tarjetas: [tarjetaInteraccion(i)] };
  },
};

export const perfilAliado: Herramienta = {
  nombre: 'perfil_aliado',
  acceso: 'sesion',
  descripcion:
    'Estado actual de la relación de Bogotá con una organización: si es aliado registrado, sus interacciones (total, vigentes, última), recomendación del semáforo, ofertas abiertas que publica y noticias del radar. Úsala para preguntas como "¿cómo vamos con la UNESCO?".',
  parametros: objeto({ nombre: { type: 'string', description: 'Nombre o sigla de la organización.' } }, ['nombre']),
  async ejecutar(a, ctx) {
    const buscado = texto(a.nombre) ?? '';
    const [its, ofs, ns] = await Promise.all([ctx.repo.interacciones(), ctx.repo.ofertas(), ctx.repo.noticias()]);
    const al = resolverAliados(buscado)[0];
    const nb = norm(al ? al.nombre.split(' ')[0] : buscado);
    const ofertas = ofs.map((o) => conFecha(o, ctx.hoy)).filter((o) => o.estado !== 'Cerrada' && ((al && o.aliadoIds.includes(al.id)) || o.oferentes.some((x) => norm(x).includes(nb)))).slice(0, 3);
    const noticias = ns.filter((n) => n.aliados.some((x) => norm(x).includes(nb)) || norm(n.titular).includes(nb)).slice(0, 2);
    const extras = { ofertas_abiertas_que_publica: ofertas.map((o) => ({ id: o.id, nombre: o.n, cierre: o.f })), noticias_relacionadas: noticias.map((n) => ({ id: n.id, titular: n.titular, senal: n.senal })) };
    const tarjetasExtra = [...ofertas.map(tarjetaOferta), ...noticias.map(tarjetaNoticia)];

    if (!al) {
      return {
        datos: { es_aliado_registrado: false, nombre_buscado: buscado, mensaje: 'No está en el catálogo de aliados de GLOBO: no hay interacciones registradas con esta organización.', ...extras },
        tarjetas: tarjetasExtra,
      };
    }
    const ev = evaluarAliado(al, its);
    const propias = its.filter((i) => i.aliados.some((x) => x.aliadoId === al.id)).sort((x, y) => y.fechaRegistro.localeCompare(x.fechaRegistro));
    return {
      datos: {
        es_aliado_registrado: true, nombre: al.nombre, pais: nombrePais(al.pais), naturaleza: al.naturaleza,
        semaforo: { nivel: NIVELES[ev.nivel].label, razones: ev.razones },
        interacciones: ev.interacciones, vigentes: ev.vigentes, ultima_interaccion: ev.ultima,
        tipos_principales: top(countBy(propias, (i) => i.tipoColaboracion), 3),
        entidades_principales: top(countBy(propias, (i) => entidadPorId.get(i.entidadId)?.sigla ?? '—'), 3),
        recientes: propias.slice(0, 3).map((i) => ({ id: i.id, nombre: i.nombre, estado: i.estado, flujo: FLUJO[i.flujo], registro: i.fechaRegistro })),
        ...extras,
      },
      tarjetas: [
        { tipo: 'aliado', id: al.id, nombre: al.nombre, nivel: NIVELES[ev.nivel].label, razones: ev.razones.slice(0, 3), interacciones: ev.interacciones, vigentes: ev.vigentes, esAliado: true },
        ...propias.slice(0, 2).map(tarjetaInteraccion),
        ...tarjetasExtra,
      ],
      enlaces: [{ label: `Interacciones con ${al.nombre.split(' ')[0]}`, to: `/interacciones${consulta({ aliado: [al.id] })}` }],
    };
  },
};

const palabras = (s: string) => new Set(norm(s).split(/[^a-z0-9ñ]+/).filter((w) => w.length > 3));
function similitud(a: string, b: string) {
  const A = palabras(a), B = palabras(b);
  if (!A.size || !B.size) return 0;
  let comun = 0;
  A.forEach((w) => B.has(w) && comun++);
  return comun / (A.size + B.size - comun);
}

export const posiblesDuplicados: Herramienta = {
  nombre: 'posibles_duplicados',
  acceso: 'sesion',
  descripcion: 'Busca interacciones parecidas a una dada (misma entidad o aliado y nombre similar) para detectar registros duplicados.',
  parametros: objeto({ id: { type: 'string', description: 'Id de la interacción. Opcional si la persona la tiene abierta.' } }),
  async ejecutar(a, ctx) {
    const i = await buscarInteraccion(idDesdeContexto(a, ctx), ctx);
    if (!i) return { datos: { error: 'No sé qué interacción revisar: pide el id.' } };
    const aliados = new Set(i.aliados.map((x) => x.aliadoId));
    const candidatas = (await ctx.repo.interacciones())
      .filter((o) => o.id !== i.id && (o.entidadId === i.entidadId || o.aliados.some((x) => aliados.has(x.aliadoId))))
      .map((o) => ({ o, s: similitud(i.nombre, o.nombre) + (o.tipoColaboracion === i.tipoColaboracion ? 0.15 : 0) + (o.entidadId === i.entidadId && o.aliados.some((x) => aliados.has(x.aliadoId)) ? 0.2 : 0) }))
      .filter((x) => x.s >= 0.45)
      .sort((x, y) => y.s - x.s)
      .slice(0, 4);
    return {
      datos: {
        interaccion: { id: i.id, nombre: i.nombre },
        posibles_duplicados: candidatas.map(({ o, s }) => ({ id: o.id, nombre: o.nombre, entidad: entidadPorId.get(o.entidadId)?.sigla, registro: o.fechaRegistro, flujo: FLUJO[o.flujo], parecido: Math.round(Math.min(1, s) * 100) + '%' })),
        nota: 'Es una comparación automática por nombre, entidad y aliado: una persona debe confirmar si es duplicado.',
      },
      tarjetas: candidatas.map(({ o }) => tarjetaInteraccion(o)),
    };
  },
};

export const tipologia: Herramienta = {
  nombre: 'tipologia',
  acceso: 'publico',
  descripcion: 'Tipología de interacciones de GLOBO 2.0: categorías, tipos, definición y ejemplo. Sin argumentos devuelve el listado; con "tipo" devuelve su definición.',
  parametros: objeto({ tipo: { type: 'string', description: 'Nombre (o parte) del tipo o categoría.' } }),
  async ejecutar(a) {
    const q = texto(a.tipo);
    if (q) {
      const tipos = TIPOLOGIA.flatMap((c) => c.tipos.map((t) => ({ ...t, categoria: c.nombre }))).filter((t) => norm(t.nombre).includes(norm(q)) || puntaje(q, `${t.nombre} ${t.definicion}`) >= 0.6);
      const cats = TIPOLOGIA.filter((c) => norm(c.nombre).includes(norm(q)));
      if (tipos.length || cats.length) {
        return {
          datos: { tipos: tipos.slice(0, 3), categorias: cats.map((c) => ({ nombre: c.nombre, descripcion: c.descripcion, tipos: c.tipos.map((t) => t.nombre) })) },
          enlaces: [{ label: 'Ver tipología', to: '/tipologia' }],
        };
      }
    }
    return {
      datos: { categorias: TIPOLOGIA.map((c) => ({ nombre: c.nombre, descripcion: c.descripcion, tipos: c.tipos.map((t) => t.nombre) })) },
      enlaces: [{ label: 'Ver tipología', to: '/tipologia' }],
    };
  },
};
