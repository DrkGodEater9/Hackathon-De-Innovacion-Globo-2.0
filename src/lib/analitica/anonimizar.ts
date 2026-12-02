// Anonimización de lo que se mide. Lo que escribe la persona nunca se guarda tal cual.

import type { Dispositivo, Origen } from './tipos';

export const MAX_BUSQUEDA = 60;
export const MAX_PREGUNTA = 100;

/**
 * Texto de búsqueda o pregunta listo para guardar: sin correos, sin teléfonos ni números largos (5 o más cifras seguidas, como
 * documentos o radicados), en minúsculas, con espacios normalizados y truncado. Los años (4 cifras) se conservan.
 */
export function anonimizarTexto(texto: string, max = MAX_BUSQUEDA): string {
  return String(texto ?? '')
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, ' ')
    .replace(/\+?\d[\d\s().-]{6,}\d/g, ' ')
    .replace(/\d{5,}/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max)
    .trim();
}
export const anonimizarBusqueda = (t: string) => anonimizarTexto(t, MAX_BUSQUEDA);
export const anonimizarPregunta = (t: string) => anonimizarTexto(t, MAX_PREGUNTA);

/** «/interacciones/2026-0001?q=x#y» → «/interacciones/:id». Los identificadores no se guardan. */
export function rutaSinParametros(ruta: string): string {
  const sola = (ruta.split('#')[0].split('?')[0] || '/').replace(/\/+$/, '') || '/';
  return sola
    .replace(/^\/interacciones\/[^/]+$/, '/interacciones/:id')
    .replace(/^\/app\/interacciones\/[^/]+\/editar$/, '/app/interacciones/:id/editar')
    .replace(/^\/app\/interacciones\/(?!nueva$)[^/]+$/, '/app/interacciones/:id')
    .replace(/^\/pais\/[^/]+$/, '/pais/:iso');
}

export const dispositivoDe = (ancho: number): Dispositivo => (ancho < 768 ? 'celular' : 'escritorio');

/** Origen simplificado de la sesión a partir del referente. */
export function origenDe(referente: string, hostPropio: string): Origen {
  if (!referente) return 'directo';
  try {
    return new URL(referente).host === hostPropio ? 'interno' : 'externo';
  } catch {
    return 'directo';
  }
}
