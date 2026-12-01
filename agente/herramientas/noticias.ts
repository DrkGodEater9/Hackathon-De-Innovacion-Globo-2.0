// Herramientas del agente Actualidad: radar de noticias y proyectos de Bogotá.

import { paisPorIso } from '../../src/data/catalogos.ts';
import { AMBITOS, PROYECTOS, type Noticia } from '../../src/data/radar.ts';
import type { Tarjeta } from '../../src/lib/chatTipos.ts';
import { interesDeNoticia } from '../../src/lib/vigia.ts';
import { consulta, elegir, entero, norm, puntaje, resolverPaises, texto } from '../util.ts';
import { listaDe, objeto, type Herramienta } from './tipos.ts';

const SENALES = ['oportunidad', 'riesgo', 'seguimiento'] as const;

export const tarjetaNoticia = (n: Noticia): Tarjeta => ({
  tipo: 'noticia', id: n.id, titular: n.titular, resumen: n.resumen, fecha: n.fecha, ambito: n.ambito, senal: n.senal,
  imagen: n.imagen || undefined, imagenAlt: n.imagenAlt || undefined, fuente: n.fuente, simulada: n.simulada,
  interes: (({ clave, esAliado }) => ({ clave, esAliado }))(interesDeNoticia(n)),
});

export const resumenNoticia = (n: Noticia) => ({
  id: n.id, fecha: n.fecha, hora: n.hora, titular: n.titular, resumen: n.resumen, ambito: n.ambito, senal: n.senal,
  lectura_para_bogota: n.lectura, paises: n.paises.map((p) => paisPorIso.get(p)?.nombre ?? p), aliados: n.aliados,
  proyecto: PROYECTOS.find((p) => p.id === n.proyecto)?.nombre, fuente: n.fuente.nombre, simulada: n.simulada,
});

export const buscarNoticias: Herramienta = {
  nombre: 'buscar_noticias',
  acceso: 'publico',
  descripcion:
    'Busca en el radar de actualidad de GLOBO (noticias internacionales relevantes para Bogotá), de la más reciente a la más antigua. Cada noticia trae su lectura para Bogotá y su señal (oportunidad, riesgo o seguimiento). Sin filtros devuelve las más recientes.',
  parametros: objeto({
    desde: { type: 'string', description: 'Fecha inicial AAAA-MM-DD (p. ej. la fecha de hoy para "noticias de hoy").' },
    hasta: { type: 'string', description: 'Fecha final AAAA-MM-DD.' },
    ambito: listaDe('Ámbito de la noticia.', AMBITOS),
    senal: listaDe('Tipo de señal.', SENALES),
    pais: listaDe('Países relacionados, por nombre.'),
    aliado: { type: 'string', description: 'Organización relacionada (p. ej. "JICA", "Unión Europea").' },
    proyecto: { type: 'string', enum: PROYECTOS.map((p) => p.id), description: 'Proyecto de Bogotá: ' + PROYECTOS.map((p) => `${p.id} = ${p.nombre}`).join('; ') },
    texto: { type: 'string', description: 'Palabras clave (opcional).' },
    limite: { type: 'integer', minimum: 1, maximum: 6, description: 'Cuántas mostrar (por defecto 4).' },
  }),
  async ejecutar(a, ctx) {
    let r = [...(await ctx.repo.noticias())];
    const sel: Record<string, string[]> = {};
    const desde = texto(a.desde), hasta = texto(a.hasta);
    if (desde && /^\d{4}-\d{2}-\d{2}$/.test(desde)) r = r.filter((n) => n.fecha >= desde);
    if (hasta && /^\d{4}-\d{2}-\d{2}$/.test(hasta)) r = r.filter((n) => n.fecha <= hasta);
    const ambitos = elegir(a.ambito, AMBITOS);
    if (ambitos.length) { r = r.filter((n) => ambitos.includes(n.ambito)); sel.ambito = ambitos; }
    const senales = elegir(a.senal, SENALES);
    if (senales.length) { r = r.filter((n) => senales.includes(n.senal)); sel.senal = senales; }
    const paises = resolverPaises(a.pais);
    if (paises.length) { r = r.filter((n) => n.paises.some((p) => paises.includes(p))); sel.pais = paises; }
    const aliado = texto(a.aliado);
    if (aliado) r = r.filter((n) => n.aliados.some((x) => norm(x).includes(norm(aliado))) || norm(`${n.titular} ${n.resumen}`).includes(norm(aliado)));
    const proyecto = texto(a.proyecto);
    if (proyecto && PROYECTOS.some((p) => p.id === proyecto)) { r = r.filter((n) => n.proyecto === proyecto); sel.proyecto = [proyecto]; }
    const q = texto(a.texto);
    if (q) r = r.filter((n) => puntaje(q, `${n.titular} ${n.resumen} ${n.lectura}`) >= 0.5);
    r.sort((x, y) => `${y.fecha} ${y.hora}`.localeCompare(`${x.fecha} ${x.hora}`));

    const muestra = r.slice(0, entero(a.limite, 4, 1, 6));
    return {
      datos: {
        fecha_referencia: ctx.hoy,
        total_encontradas: r.length,
        resultados: muestra.map(resumenNoticia),
        nota: muestra.some((n) => n.simulada) ? 'Estas noticias son SIMULADAS para el prototipo: dilo en la respuesta.' : undefined,
      },
      tarjetas: muestra.map(tarjetaNoticia),
      enlaces: [{ label: 'Abrir Actualidad', to: `/actualidad${consulta(sel)}` }],
    };
  },
};

export const proyectosBogota: Herramienta = {
  nombre: 'proyectos_bogota',
  acceso: 'publico',
  descripcion: 'Lista los proyectos estratégicos de Bogotá que sigue el radar y cuántas noticias tiene cada uno.',
  parametros: objeto({}),
  async ejecutar(_a, ctx) {
    const ns = await ctx.repo.noticias();
    return {
      datos: PROYECTOS.map((p) => ({ id: p.id, nombre: p.nombre, sector: p.sector, noticias: ns.filter((n) => n.proyecto === p.id).length })),
    };
  },
};
