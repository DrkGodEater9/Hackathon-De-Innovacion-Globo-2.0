// Herramientas del Vigía internacional (plan §8): hallazgos clasificados contra el Plan de Desarrollo y filtro ciudadano.

import { OBJETIVOS, PROGRAMAS, programaPorCodigo } from '../../src/data/pdd.ts';
import type { Tarjeta } from '../../src/lib/chatTipos.ts';
import { calcularPrioridad, MIN_INTERESES_NUEVO_ALIADO } from '../../src/lib/prioridad.ts';
import { METAS, TIPOS_HALLAZGO, type Hallazgo } from '../../src/lib/vigia.ts';
import type { ConteoInteres } from '../repositorio/tipos.ts';
import { booleano, consulta, elegir, entero, lista, norm, puntaje, recortar, texto } from '../util.ts';
import { listaDe, objeto, type CtxHerramienta, type Herramienta } from './tipos.ts';

const TIPOS = Object.keys(TIPOS_HALLAZGO) as Hallazgo['tipo'][];
const dias = (hoy: string, f: string | null) => (f ? Math.round((new Date(f).getTime() - new Date(hoy).getTime()) / 864e5) : null);

export const tarjetaHallazgo = (h: Hallazgo, intereses: number, hoy: string, confirmar = false): Tarjeta => ({
  tipo: 'hallazgo', id: h.id, titulo: h.titulo, organizacion: h.organizacion, esAliado: h.esAliado, tipoHallazgo: TIPOS_HALLAZGO[h.tipo],
  programas: h.pdd.programas.map((p) => `${p}. ${programaPorCodigo.get(p)?.nombre ?? ''}`), metas: h.pdd.metas, cierre: h.cierre, dias: dias(hoy, h.cierre),
  relevancia: h.relevancia, intereses, url: h.url, fuente: h.fuente.nombre, clave: h.id, confirmarInteres: confirmar || undefined,
});

/** Programas por código («26») o por nombre o tema («movilidad sostenible», «metro»). */
function resolverProgramas(v: unknown): number[] {
  const out = new Set<number>();
  for (const x of lista(v)) {
    const n = Number(String(x).replace(/\D/g, ''));
    if (programaPorCodigo.has(n) && /^\s*\d+\s*$/.test(String(x))) { out.add(n); continue; }
    const q = norm(String(x));
    const mejor = PROGRAMAS.map((p) => ({ p, s: Math.max(puntaje(q, p.nombre), ...p.claves.map((k) => (q.includes(k) || k.includes(q) ? 1 : 0))) }))
      .sort((a, b) => b.s - a.s)[0];
    if (mejor && mejor.s >= 0.5) out.add(mejor.p.codigo);
  }
  return [...out];
}

async function conPrioridad(ctx: CtxHerramienta) {
  const [hallazgos, intereses] = await Promise.all([ctx.repo.hallazgos(ctx.hoy), ctx.repo.intereses()]);
  const n = (h: Hallazgo, m: Map<string, ConteoInteres>) => m.get(h.id)?.total ?? 0;
  return hallazgos.map((h) => ({ h, intereses: n(h, intereses), prioridad: calcularPrioridad(h, n(h, intereses), ctx.hoy).total }));
}

const resumen = (x: { h: Hallazgo; intereses: number; prioridad: number }, hoy: string) => ({
  id: x.h.id, titulo: x.h.titulo, tipo: x.h.tipo, organizacion: x.h.organizacion, es_aliado: x.h.esAliado,
  programas: x.h.pdd.programas.map((p) => `${p} ${programaPorCodigo.get(p)?.nombre}`), metas: x.h.pdd.metas, cierre: x.h.cierre, dias_para_cierre: dias(hoy, x.h.cierre),
  relevancia: x.h.relevancia, intereses_ciudadanos: x.intereses, prioridad: x.prioridad, justificacion: recortar(x.h.justificacion, 200),
  clasificado: x.h.conIA ? 'con IA' : 'por palabras (pendiente de lectura)', fuente: x.h.fuente.nombre, origen: x.h.origen,
});

export const buscarHallazgos: Herramienta = {
  nombre: 'buscar_hallazgos',
  acceso: 'publico',
  descripcion:
    'Busca hallazgos del Vigía internacional (fondos, becas, convocatorias, premios, eventos, llamados de redes y noticias de fuentes oficiales) clasificados según el Plan Distrital de Desarrollo 2024-2027: por programa (1 a 38), meta del Anexo 4, tipo, si la organización ya es aliada de Bogotá y si tiene interés ciudadano. Ordena por prioridad (relevancia + interés ciudadano + urgencia).',
  parametros: objeto({
    programa: listaDe('Programas del plan, por código (p. ej. "26") o por nombre/tema (p. ej. "movilidad sostenible", "cuidado", "redes de ciudades").'),
    objetivo: { type: 'integer', minimum: 1, maximum: 5, description: OBJETIVOS.map((o) => `${o.codigo} = ${o.nombre}`).join('; ') },
    meta: { type: 'integer', enum: METAS.map((m) => m.id), description: 'Meta del Anexo 4: ' + METAS.map((m) => `${m.id} = ${m.meta}`).join('; ') },
    tipo: listaDe('Tipo de hallazgo.', TIPOS),
    solo_no_aliados: { type: 'boolean', description: 'Solo organizaciones que aún no son aliadas de Bogotá.' },
    solo_abiertas: { type: 'boolean', description: 'Solo los que no han cerrado (por defecto true).' },
    con_interes: { type: 'boolean', description: 'Solo los que tienen interés ciudadano («Me interesa»).' },
    texto: { type: 'string', description: 'Palabras clave (opcional).' },
    limite: { type: 'integer', minimum: 1, maximum: 6, description: 'Cuántos mostrar (por defecto 4).' },
  }),
  async ejecutar(a, ctx) {
    let r = await conPrioridad(ctx);
    const sel: Record<string, string[]> = {};
    const programas = resolverProgramas(a.programa);
    if (programas.length) { r = r.filter((x) => x.h.pdd.programas.some((p) => programas.includes(p))); sel.programa = programas.map(String); }
    const obj = entero(a.objetivo, 0, 0, 5);
    if (obj) { r = r.filter((x) => x.h.pdd.objetivo === obj); sel.objetivo = [String(obj)]; }
    const meta = Number(a.meta);
    if (METAS.some((m) => m.id === meta)) { r = r.filter((x) => x.h.pdd.metas.includes(meta)); sel.meta = [String(meta)]; }
    const tipos = elegir(a.tipo, TIPOS);
    if (tipos.length) { r = r.filter((x) => tipos.includes(x.h.tipo)); sel.tipo = tipos; }
    if (booleano(a.solo_no_aliados)) { r = r.filter((x) => !x.h.esAliado && x.h.organizacion !== 'Sin identificar'); sel.relacion = ['No es aliado']; }
    if (a.solo_abiertas !== false) r = r.filter((x) => !x.h.cierre || x.h.cierre >= ctx.hoy);
    if (booleano(a.con_interes)) r = r.filter((x) => x.intereses > 0);
    const q = texto(a.texto);
    if (q) r = r.filter((x) => puntaje(q, `${x.h.titulo} ${x.h.resumen} ${x.h.organizacion}`) >= 0.5);
    r.sort((x, y) => y.prioridad - x.prioridad);
    const muestra = r.slice(0, entero(a.limite, 4, 1, 6));
    return {
      datos: {
        total: r.length,
        filtros: { programas: programas.map((p) => `${p} ${programaPorCodigo.get(p)?.nombre}`), meta: sel.meta, tipo: tipos },
        hallazgos: muestra.map((x) => resumen(x, ctx.hoy)),
        nota: 'Los hallazgos del Vigía en este prototipo son simulados; las ofertas del boletín son reales. Cada tarjeta tiene el enlace oficial y el botón «Me interesa para Bogotá».',
      },
      tarjetas: muestra.map((x) => tarjetaHallazgo(x.h, x.intereses, ctx.hoy)),
      enlaces: ctx.sesion ? [{ label: 'Abrir en la bandeja del Vigía', to: `/app/vigia${consulta(sel)}` }] : [{ label: 'Ver oportunidades', to: '/oportunidades' }],
    };
  },
};

export const registrarInteresHerramienta: Herramienta = {
  nombre: 'registrar_interes',
  acceso: 'publico',
  descripcion:
    'Prepara el registro de «Me interesa para Bogotá» de un hallazgo (filtro ciudadano). NO registra nada: devuelve una tarjeta con el botón para que la persona confirme. Úsala solo si la persona pide marcar su interés y ya sabes el id del hallazgo (de buscar_hallazgos).',
  parametros: objeto({ id: { type: 'string', description: 'Id del hallazgo (p. ej. VG-006 u OF-…).' } }, ['id']),
  async ejecutar(a, ctx) {
    const id = texto(a.id) ?? '';
    const r = await conPrioridad(ctx);
    const x = r.find((y) => y.h.id === id) ?? r.find((y) => norm(y.h.titulo).includes(norm(id)));
    if (!x) return { datos: { error: `No encontré el hallazgo «${id}». Búscalo primero con buscar_hallazgos.` } };
    return {
      datos: { id: x.h.id, titulo: x.h.titulo, instruccion: 'Pide a la persona que confirme en la tarjeta (botón «Me interesa para Bogotá»). No digas que ya quedó registrado.' },
      tarjetas: [tarjetaHallazgo(x.h, x.intereses, ctx.hoy, true)],
    };
  },
};

export const bandejaVigia: Herramienta = {
  nombre: 'bandeja_vigia',
  acceso: 'sesion',
  descripcion:
    'Bandeja del Vigía para funcionarios: hallazgos priorizados por IA, priorizados por la ciudadanía, o «nuevos aliados potenciales» (organizaciones que no están en el catálogo y acumulan hallazgos e intereses ciudadanos). Sirve para preguntas como «¿qué organizaciones no aliadas pide más la ciudadanía?».',
  parametros: objeto({
    vista: { type: 'string', enum: ['ia', 'ciudadania', 'nuevos_aliados'], description: 'Qué priorizar (por defecto ia).' },
    programa: listaDe('Programas del plan (código o nombre).'),
    limite: { type: 'integer', minimum: 1, maximum: 8, description: 'Cuántos (por defecto 5).' },
  }),
  async ejecutar(a, ctx) {
    let r = (await conPrioridad(ctx)).filter((x) => !x.h.cierre || x.h.cierre >= ctx.hoy);
    const programas = resolverProgramas(a.programa);
    if (programas.length) r = r.filter((x) => x.h.pdd.programas.some((p) => programas.includes(p)));
    const vista = texto(a.vista) ?? 'ia';
    const limite = entero(a.limite, 5, 1, 8);
    const enlace = [{ label: 'Abrir la bandeja del Vigía', to: '/app/vigia' }];
    if (vista === 'nuevos_aliados') {
      const m = new Map<string, { organizacion: string; hallazgos: number; intereses: number; ejemplos: string[] }>();
      for (const x of r) {
        if (x.h.esAliado || x.h.organizacion === 'Sin identificar') continue;
        const g = m.get(x.h.organizacion) ?? { organizacion: x.h.organizacion, hallazgos: 0, intereses: 0, ejemplos: [] };
        g.hallazgos++; g.intereses += x.intereses; if (g.ejemplos.length < 2) g.ejemplos.push(x.h.titulo);
        m.set(x.h.organizacion, g);
      }
      const orgs = [...m.values()].sort((p, q) => q.intereses - p.intereses || q.hallazgos - p.hallazgos).slice(0, limite);
      return { datos: { regla: `Posible nuevo aliado = no está en el catálogo y tiene ${MIN_INTERESES_NUEVO_ALIADO} o más intereses ciudadanos.`, organizaciones: orgs.map((g) => ({ ...g, posible_nuevo_aliado: g.intereses >= MIN_INTERESES_NUEVO_ALIADO })) }, enlaces: enlace };
    }
    r.sort((x, y) => (vista === 'ciudadania' ? y.intereses - x.intereses || y.prioridad - x.prioridad : y.prioridad - x.prioridad));
    if (vista === 'ciudadania') r = r.filter((x) => x.intereses > 0);
    const muestra = r.slice(0, limite);
    return { datos: { vista, total: r.length, hallazgos: muestra.map((x) => resumen(x, ctx.hoy)) }, tarjetas: muestra.map((x) => tarjetaHallazgo(x.h, x.intereses, ctx.hoy)), enlaces: enlace };
  },
};
