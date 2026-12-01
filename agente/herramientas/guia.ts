// Herramientas del agente Guía: ayuda de uso y navegación por la aplicación.

import { MANUAL } from '../conocimiento/manual.ts';
import { consulta, norm, resolverPaises, texto } from '../util.ts';
import { objeto, type Herramienta } from './tipos.ts';

const DESTINOS: Record<string, { ruta: string; label: string; sesion?: boolean }> = {
  inicio: { ruta: '/', label: 'Inicio' },
  mapa: { ruta: '/?vista=mapa', label: 'Mapa por país' },
  actualidad: { ruta: '/actualidad', label: 'Actualidad' },
  indices: { ruta: '/indices', label: 'Índices' },
  oportunidades: { ruta: '/oportunidades', label: 'Oportunidades' },
  tipologia: { ruta: '/tipologia', label: 'Tipología' },
  ficha_pais: { ruta: '/pais', label: 'Ficha de país' },
  acerca: { ruta: '/acerca', label: 'Acerca de GLOBO' },
  ingresar: { ruta: '/ingresar', label: 'Iniciar sesión' },
  interacciones: { ruta: '/app/interacciones', label: 'Interacciones', sesion: true },
  nueva_interaccion: { ruta: '/app/interacciones/nueva', label: 'Nueva interacción', sesion: true },
  reportes: { ruta: '/app/reportes', label: 'Reportes', sesion: true },
  relacionamiento: { ruta: '/app/relacionamiento', label: '¿Con quién conversar?', sesion: true },
  administracion: { ruta: '/app/administracion', label: 'Catálogos y usuarios', sesion: true },
  manual: { ruta: '/app/manual', label: 'Manual de usuario', sesion: true },
};

export const navegar: Herramienta = {
  nombre: 'navegar',
  acceso: 'publico',
  descripcion: 'Devuelve un enlace (botón) para abrir una sección de GLOBO, con filtros opcionales. Úsala cuando la persona pida "llévame a…" o "¿dónde veo…?".',
  parametros: objeto({
    destino: { type: 'string', enum: Object.keys(DESTINOS) },
    pais: { type: 'string', description: 'Para ficha_pais: nombre del país.' },
    filtros: { type: 'object', description: 'Filtros de la página como {"tema":["Movilidad"]}.', additionalProperties: { type: 'array', items: { type: 'string' } } },
  }, ['destino']),
  async ejecutar(a, ctx) {
    const d = DESTINOS[texto(a.destino) ?? ''];
    if (!d) return { datos: { error: 'Destino desconocido', destinos: Object.keys(DESTINOS) } };
    if (d.sesion && !ctx.sesion) return { datos: { requiere_sesion: true, mensaje: `${d.label} requiere iniciar sesión.` }, enlaces: [{ label: 'Iniciar sesión', to: '/ingresar' }] };
    let ruta = d.ruta;
    if (texto(a.destino) === 'ficha_pais') {
      const iso = resolverPaises(a.pais)[0];
      if (!iso || iso === 'MULTI') return { datos: { error: 'No reconocí el país.' } };
      ruta = `/pais/${iso}`;
    }
    const filtros = a.filtros && typeof a.filtros === 'object' ? (a.filtros as Record<string, string[]>) : {};
    const q = consulta(Object.fromEntries(Object.entries(filtros).map(([k, v]) => [k, Array.isArray(v) ? v.map(String) : [String(v)]])));
    const to = ruta.includes('?') && q ? `${ruta}&${q.slice(1)}` : `${ruta}${q}`;
    return { datos: { enlace_listo: true, seccion: d.label }, enlaces: [{ label: `Abrir ${d.label}`, to }] };
  },
};

export const ayudaApp: Herramienta = {
  nombre: 'ayuda_app',
  acceso: 'publico',
  descripcion: 'Busca en el manual de GLOBO 2.0 cómo hacer algo en la aplicación (registrar, aprobar, reportes, filtros, sesión, accesibilidad…).',
  parametros: objeto({ pregunta: { type: 'string' } }, ['pregunta']),
  async ejecutar(a) {
    const q = norm(texto(a.pregunta) ?? '');
    const temas = MANUAL.map((t) => ({ t, s: t.claves.filter((k) => q.includes(k)).length })).filter((x) => x.s > 0).sort((x, y) => y.s - x.s).map((x) => x.t);
    if (!temas.length) return { datos: { temas_disponibles: MANUAL.map((t) => t.titulo) } };
    return {
      datos: temas.slice(0, 2).map(({ titulo, texto: t }) => ({ titulo, texto: t })),
      enlaces: temas.slice(0, 2).flatMap((t) => (t.enlace ? [t.enlace] : [])),
    };
  },
};
