// Herramientas del agente Oportunidades: búsqueda en el Boletín de Oferta Internacional.

import { paisPorIso } from '../../src/data/catalogos.ts';
import type { Tarjeta } from '../../src/lib/chatTipos.ts';
import { interesDeOferta } from '../../src/lib/vigia.ts';
import {
  cierreOferta, diasEntre, ELEGIBILIDADES, estadoOferta, NIVELES_EDUCATIVOS, PUBLICOS, TEMAS_RE, TIPOS_OFERTA, type Oferta,
} from '../../src/lib/oferta.ts';
import { booleano, consulta, elegir, entero, lista, norm, puntaje, recortar, resolverPaises, texto } from '../util.ts';
import { listaDe, objeto, type Herramienta } from './tipos.ts';

const NIVELES = NIVELES_EDUCATIVOS.filter((n) => n !== 'No aplica');
const TEMAS = TEMAS_RE.map(([t]) => t);
const POSGRADO = ['Maestría', 'Doctorado', 'Posdoctorado', 'Posgrado (sin especificar)'];
const PRIORIDAD_ELEGIBILIDAD = new Map<string, number>(ELEGIBILIDADES.map((e, i) => [e, i]));

/** Recalcula días, estado y rango de cierre con la fecha de referencia del servidor. */
export function conFecha(o: Oferta, hoy: string): Oferta {
  const dias = diasEntre(hoy, o.f);
  return { ...o, dias, estado: estadoOferta(dias), cierre: cierreOferta(dias) };
}

export const tarjetaOferta = (o: Oferta): Tarjeta => ({
  tipo: 'oportunidad', id: o.id, titulo: o.n, oferente: o.oferentes[0], tipoOferta: o.t, nivel: o.nivel.filter((n) => n !== 'No aplica'),
  cierre: o.f, dias: o.dias, estado: o.estado, financiacion: o.financiacion, modalidad: o.modalidad, url: o.u,
  interes: (({ clave, esAliado }) => ({ clave, esAliado }))(interesDeOferta(o)),
});

const resumenOferta = (o: Oferta) => ({
  id: o.id, nombre: o.n, tipo: o.t, oferente: o.oferentes.join(', ') || 'sin identificar', nivel: o.nivel, dirigida_a: o.publico,
  elegibilidad: o.elegibilidad, cierre: o.f, dias_para_cierre: o.dias, estado: o.estado, financiacion: o.financiacion, modalidad: o.modalidad,
  resumen: recortar(o.d, 220),
});

export const buscarOportunidades: Herramienta = {
  nombre: 'buscar_oportunidades',
  acceso: 'publico',
  descripcion:
    'Busca becas, cursos, subvenciones, convocatorias y premios del Boletín de Oferta Internacional para Bogotá. Por defecto solo devuelve ofertas abiertas, ordenadas por fecha de cierre. Para "posgrado" usa los niveles Maestría, Doctorado, Posdoctorado y Posgrado (sin especificar). Para "universitarios" usa nivel Pregrado y/o público "Jóvenes y estudiantes".',
  parametros: objeto({
    texto: { type: 'string', description: 'Palabras clave para buscar en el nombre y la descripción (opcional).' },
    nivel: listaDe('Nivel educativo.', NIVELES),
    publico: listaDe('A quién va dirigida.', PUBLICOS),
    tema: listaDe('Tema.', TEMAS),
    tipo: listaDe('Tipo de oferta.', TIPOS_OFERTA),
    elegible_colombia: { type: 'boolean', description: 'true si la persona está en Colombia: prioriza las que mencionan a Colombia, América Latina o alcance global.' },
    pais_oferente: listaDe('País del oferente, por nombre (p. ej. "Japón").'),
    oferente: { type: 'string', description: 'Organización oferente (p. ej. "BID", "UNESCO").' },
    financiacion: { type: 'string', enum: ['Con financiación o premio', 'Sin financiación o gratuita'] },
    modalidad: { type: 'string', enum: ['Virtual', 'Presencial'] },
    cierra_en_dias: { type: 'integer', description: 'Solo las que cierran dentro de este número de días.' },
    incluir_cerradas: { type: 'boolean', description: 'true solo si la persona pide ofertas pasadas o ya cerradas.' },
    limite: { type: 'integer', minimum: 1, maximum: 8, description: 'Cuántas mostrar (por defecto 5).' },
  }),
  async ejecutar(a, ctx) {
    let r = (await ctx.repo.ofertas()).map((o) => conFecha(o, ctx.hoy));
    const sel: Record<string, string[]> = {};

    if (!booleano(a.incluir_cerradas)) {
      r = r.filter((o) => o.estado !== 'Cerrada');
      sel.estado = ['Abierta', 'Por cerrar'];
    }
    let niveles = elegir(a.nivel, NIVELES);
    if (lista(a.nivel).some((n) => /posgrado|postgrad/i.test(n))) niveles = [...new Set([...niveles, ...POSGRADO])];
    if (niveles.length) { r = r.filter((o) => o.nivel.some((n) => niveles.includes(n))); sel.nivel = niveles; }
    const publico = elegir(a.publico, PUBLICOS);
    if (publico.length) { r = r.filter((o) => o.publico.some((p) => publico.includes(p))); sel.publico = publico; }
    const temas = elegir(a.tema, TEMAS);
    if (temas.length) { r = r.filter((o) => o.temas.some((t) => temas.includes(t))); sel.tema = temas; }
    const tipos = elegir(a.tipo, TIPOS_OFERTA);
    if (tipos.length) { r = r.filter((o) => tipos.includes(o.t)); sel.tipo = tipos; }
    const paises = resolverPaises(a.pais_oferente);
    if (paises.length) { r = r.filter((o) => o.paises.some((p) => paises.includes(p))); sel.pais = paises; }
    const oferente = texto(a.oferente);
    if (oferente) r = r.filter((o) => norm([...o.oferentes, o.n, o.d].join(' ')).includes(norm(oferente)));
    const fin = texto(a.financiacion);
    if (fin) { r = r.filter((o) => o.financiacion === fin); sel.financiacion = [fin]; }
    const mod = texto(a.modalidad);
    if (mod) { r = r.filter((o) => o.modalidad === mod); sel.modalidad = [mod]; }
    if (a.cierra_en_dias != null) {
      const d = entero(a.cierra_en_dias, 30, 0, 3650);
      r = r.filter((o) => o.dias >= 0 && o.dias <= d);
    }
    const q = texto(a.texto);
    if (q) r = r.filter((o) => puntaje(q, `${o.n} ${o.d} ${o.oferentes.join(' ')}`) >= 0.5);

    const colombia = booleano(a.elegible_colombia);
    r.sort((x, y) => {
      if (colombia) {
        const d = (PRIORIDAD_ELEGIBILIDAD.get(x.elegibilidad) ?? 9) - (PRIORIDAD_ELEGIBILIDAD.get(y.elegibilidad) ?? 9);
        if (d) return d;
      }
      const cx = x.dias < 0, cy = y.dias < 0;
      if (cx !== cy) return cx ? 1 : -1;
      return cx ? y.f.localeCompare(x.f) : x.dias - y.dias;
    });

    const limite = entero(a.limite, 5, 1, 8);
    const muestra = r.slice(0, limite);
    const porElegibilidad = colombia ? Object.fromEntries(ELEGIBILIDADES.map((e) => [e, r.filter((o) => o.elegibilidad === e).length])) : undefined;
    return {
      datos: {
        fecha_referencia: ctx.hoy,
        total_encontradas: r.length,
        mostradas: muestra.length,
        por_elegibilidad: porElegibilidad,
        resultados: muestra.map(resumenOferta),
        nota: 'Nivel y elegibilidad se infieren del texto del boletín: pide a la persona verificar requisitos en el enlace oficial.',
      },
      tarjetas: muestra.map(tarjetaOferta),
      enlaces: [{ label: r.length > muestra.length ? `Ver las ${r.length} en Oportunidades` : 'Abrir Oportunidades', to: `/oportunidades${consulta(sel)}` }],
    };
  },
};

export const detalleOportunidad: Herramienta = {
  nombre: 'detalle_oportunidad',
  acceso: 'publico',
  descripcion: 'Devuelve la descripción completa de una oferta del boletín a partir de su id (OF-…). Úsala para comparar ofertas o responder sobre requisitos.',
  parametros: objeto({ ids: listaDe('Ids de las ofertas (máximo 3).') }, ['ids']),
  async ejecutar(a, ctx) {
    const ids = lista(a.ids).slice(0, 3);
    const todas = await ctx.repo.ofertas();
    const encontradas = ids.map((id) => todas.find((o) => o.id === id)).filter((o): o is Oferta => !!o).map((o) => conFecha(o, ctx.hoy));
    if (!encontradas.length) return { datos: { error: 'No encontré ofertas con esos ids. Usa primero buscar_oportunidades.' } };
    return {
      datos: encontradas.map((o) => ({
        ...resumenOferta(o), descripcion_completa: o.d, paises_mencionados: o.paises.map((p) => paisPorIso.get(p)?.nombre ?? p), temas: o.temas,
        relacion_con_bogota: o.relacion,
      })),
      tarjetas: encontradas.map(tarjetaOferta),
    };
  },
};
