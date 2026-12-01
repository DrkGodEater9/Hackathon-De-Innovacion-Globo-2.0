// Herramientas del agente Analista: contexto estratégico, semáforo y reglas institucionales.

import { aliadoPorId, entidadPorId, nombrePais } from '../../src/data/catalogos.ts';
import { INDICES, tendencia } from '../../src/data/indices.ts';
import { PROYECTOS } from '../../src/data/radar.ts';
import { norm } from '../../src/lib/format.ts';
import { evaluarAliado, evaluarTodos, NIVELES, ORDEN_NIVEL, type Nivel } from '../../src/lib/relacionamiento.ts';
import { paisesDe } from '../../src/lib/stats.ts';
import { REGLAS } from '../conocimiento/reglas.ts';
import { elegir, entero, resolverAliados, resolverPaises, resolverSectores, texto } from '../util.ts';
import { buscarInteraccion, detalleInteraccion, idDesdeContexto, tarjetaInteraccion } from './interacciones.ts';
import { resumenNoticia, tarjetaNoticia } from './noticias.ts';
import { listaDe, objeto, type Herramienta } from './tipos.ts';

export const contextoInteraccion: Herramienta = {
  nombre: 'contexto_interaccion',
  acceso: 'sesion',
  descripcion:
    'Todo lo necesario para analizar si una interacción conviene a Bogotá: detalle, recomendación del semáforo para cada aliado, noticias del radar de sus países y aliados, proyectos de Bogotá relacionados e índices internacionales a los que aporta.',
  parametros: objeto({ id: { type: 'string', description: 'Id de la interacción. Opcional si la persona la tiene abierta.' } }),
  async ejecutar(a, ctx) {
    const i = await buscarInteraccion(idDesdeContexto(a, ctx), ctx);
    if (!i) return { datos: { error: 'No sé qué interacción analizar: pide el id o que la abra.' } };
    const [its, ns] = await Promise.all([ctx.repo.interacciones(), ctx.repo.noticias()]);
    const paises = paisesDe(i).filter((p): p is string => !!p);
    const nombres = new Set(i.aliados.map((x) => aliadoPorId.get(x.aliadoId)?.nombre));
    const noticias = ns.filter((n) => n.paises.some((p) => paises.includes(p)) || n.aliados.some((x) => nombres.has(x))).slice(0, 4);
    const sector = entidadPorId.get(i.entidadId)?.sector;
    const texto_i = norm(`${i.nombre} ${i.descripcion}`);
    const proyectos = PROYECTOS.filter((p) => p.sector === sector || p.claves.some((k) => texto_i.includes(norm(k))));
    return {
      datos: {
        interaccion: detalleInteraccion(i),
        semaforo_aliados: i.aliados.map((x) => {
          const al = aliadoPorId.get(x.aliadoId);
          if (!al) return { aliado: x.aliadoId, nivel: 'Sin datos' };
          const ev = evaluarAliado(al, its);
          return { aliado: al.nombre, pais: nombrePais(al.pais), nivel: NIVELES[ev.nivel].label, razones: ev.razones };
        }),
        noticias_relacionadas: noticias.map(resumenNoticia),
        proyectos_bogota_relacionados: proyectos.map((p) => p.nombre),
        indices_a_los_que_aporta: INDICES.filter((ix) => ix.aportan.includes(i.tipoColaboracion)).map((ix) => ({ indice: `${ix.nombre} (${ix.organizacion})`, puesto_bogota: tendencia(ix).ult })),
        nota: 'Noticias y verificaciones de listas son simuladas en el prototipo.',
      },
      tarjetas: [tarjetaInteraccion(i), ...noticias.slice(0, 2).map(tarjetaNoticia)],
    };
  },
};

export const semaforo: Herramienta = {
  nombre: 'semaforo',
  acceso: 'sesion',
  descripcion:
    'Semáforo de relacionamiento: recomienda con quién conversar (Priorizar, Mantener, Reactivar, Explorar, Precaución, No relacionar) con sus razones. Filtra por organización, país, sector o nivel.',
  parametros: objeto({
    organizacion: { type: 'string', description: 'Nombre o sigla de una organización.' },
    pais: listaDe('Países, por nombre.'),
    sector: listaDe('Sector distrital (p. ej. Movilidad).'),
    nivel: listaDe('Niveles del semáforo.', ORDEN_NIVEL.map((n) => NIVELES[n].label)),
    limite: { type: 'integer', minimum: 1, maximum: 8 },
  }),
  async ejecutar(a, ctx) {
    const its = await ctx.repo.interacciones();
    let evs = evaluarTodos(its);
    const org = texto(a.organizacion);
    if (org) {
      const ids = new Set(resolverAliados(org).map((x) => x.id));
      evs = evs.filter((e) => (e.aliadoId && ids.has(e.aliadoId)) || norm(e.nombre).includes(norm(org)));
    }
    const paises = resolverPaises(a.pais);
    if (paises.length) evs = evs.filter((e) => e.aliadoId && paises.includes(aliadoPorId.get(e.aliadoId)?.pais ?? 'MULTI'));
    const sectores = resolverSectores(a.sector);
    if (sectores.length) {
      const ids = new Set(its.filter((i) => sectores.includes(entidadPorId.get(i.entidadId)?.sector ?? '')).flatMap((i) => i.aliados.map((x) => x.aliadoId)));
      evs = evs.filter((e) => e.aliadoId && ids.has(e.aliadoId));
    }
    const niveles = elegir(a.nivel, ORDEN_NIVEL.map((n) => NIVELES[n].label));
    if (niveles.length) evs = evs.filter((e) => niveles.includes(NIVELES[e.nivel].label));
    evs.sort((x, y) => ORDEN_NIVEL.indexOf(x.nivel) - ORDEN_NIVEL.indexOf(y.nivel) || y.interacciones - x.interacciones);
    const muestra = evs.slice(0, entero(a.limite, 5, 1, 8));
    return {
      datos: {
        total: evs.length,
        por_nivel: Object.fromEntries(ORDEN_NIVEL.map((n: Nivel) => [NIVELES[n].label, evs.filter((e) => e.nivel === n).length])),
        resultados: muestra.map((e) => ({ nombre: e.nombre, pais: e.pais, nivel: NIVELES[e.nivel].label, razones: e.razones, es_aliado: e.esAliado, motivo_del_contacto: e.motivo })),
        nota: 'El semáforo es una ayuda calculada con reglas visibles; la decisión es de la Consejería. Las alertas de listas son simuladas.',
      },
      tarjetas: muestra.map((e) => ({ tipo: 'aliado' as const, id: e.aliadoId ?? e.nombre, nombre: e.nombre, nivel: NIVELES[e.nivel].label, razones: e.razones.slice(0, 3), interacciones: e.interacciones, vigentes: e.vigentes, esAliado: e.esAliado })),
      enlaces: [{ label: 'Abrir el semáforo', to: '/app/relacionamiento' }],
    };
  },
};

export const reglasInstitucionales: Herramienta = {
  nombre: 'reglas_institucionales',
  acceso: 'sesion',
  descripcion: 'Reglas que debe aplicar el análisis: neutralidad política, periodo electoral, debida diligencia, conflicto de interés y criterios de beneficio para Bogotá. Úsalas siempre que el análisis toque política, riesgos o pertinencia.',
  parametros: objeto({ temas: listaDe('Temas a consultar.', REGLAS.map((r) => r.id)) }),
  async ejecutar(a) {
    const ids = elegir(a.temas, REGLAS.map((r) => r.id));
    const reglas = ids.length ? REGLAS.filter((r) => ids.includes(r.id)) : REGLAS;
    return { datos: { reglas, aviso: 'Borrador del prototipo: validar con la oficina jurídica.' } };
  },
};

export const indicesInternacionales: Herramienta = {
  nombre: 'listar_indices',
  acceso: 'publico',
  descripcion: 'Índices internacionales donde aparece Bogotá: posición, tendencia, qué miden, qué sectores los mueven y qué tipos de interacción aportan. Filtra por sector o por nombre del índice.',
  parametros: objeto({
    sector: listaDe('Sector distrital.'),
    nombre: { type: 'string', description: 'Nombre del índice u organización (p. ej. "Kearney", "QS").' },
  }),
  async ejecutar(a, ctx) {
    let ixs = INDICES;
    const nombre = texto(a.nombre);
    if (nombre) ixs = ixs.filter((ix) => norm(`${ix.nombre} ${ix.organizacion}`).includes(norm(nombre)));
    const sectores = resolverSectores(a.sector);
    if (sectores.length) ixs = ixs.filter((ix) => ix.sectores.some((s) => sectores.includes(s)));
    const its = ixs.length <= 2 ? await ctx.repo.interacciones() : [];
    return {
      datos: {
        total: ixs.length,
        indices: ixs.slice(0, 8).map((ix) => {
          const t = tendencia(ix);
          return {
            id: ix.id, nombre: ix.nombre, organizacion: ix.organizacion, mide: ix.mide, alcance: ix.alcance, puesto: t.ult, de: ix.ciudades,
            tendencia: t.mejora > 0 ? 'mejora' : t.mejora < 0 ? 'empeora' : 'sin cambio', sectores: ix.sectores, palancas: ix.palancas,
            interacciones_que_aportan: its.length ? its.filter((i) => ix.aportan.includes(i.tipoColaboracion)).length : undefined,
          };
        }),
        nota: 'Las posiciones del prototipo son ilustrativas.',
      },
      tarjetas: ixs.slice(0, 6).map((ix) => {
        const t = tendencia(ix);
        return { tipo: 'indice' as const, id: ix.id, nombre: ix.nombre, organizacion: ix.organizacion, puesto: t.ult, de: ix.ciudades, tendencia: t.mejora > 0 ? 'mejora' as const : t.mejora < 0 ? 'empeora' as const : 'sin cambio' as const, url: ix.url, enlace: '/indices' };
      }),
      enlaces: [{ label: 'Abrir Índices', to: sectores.length ? `/indices?sector=${encodeURIComponent(sectores[0])}` : '/indices' }],
    };
  },
};
