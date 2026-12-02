// Enlaces entre la medición y React: consentimiento reactivo, vistas de página, clics marcados y búsquedas.

import { useEffect, useRef, useSyncExternalStore } from 'react';
import { CELDAS } from './agregar';
import { EVENTO_CONSENTIMIENTO, leerConsentimiento, type Consentimiento } from './consentimiento';
import { busqueda, clic, fijarRutaActual, vista } from './rastreador';
import { rutaSinParametros } from './anonimizar';

const suscribir = (cb: () => void) => {
  window.addEventListener(EVENTO_CONSENTIMIENTO, cb);
  window.addEventListener('storage', cb);
  return () => { window.removeEventListener(EVENTO_CONSENTIMIENTO, cb); window.removeEventListener('storage', cb); };
};
export const useConsentimiento = (): Consentimiento => useSyncExternalStore(suscribir, leerConsentimiento, () => null);

/** Registra la vista de cada página (ruta sin parámetros) y, si la persona acepta en esa página, también la actual. */
export function useRastreoRuta(pathname: string) {
  const consentimiento = useConsentimiento();
  fijarRutaActual(pathname); // en memoria, sin guardar nada: solo para saber en qué pantalla ocurre cada evento
  useEffect(() => { if (consentimiento === 'medicion') vista(rutaSinParametros(pathname)); }, [pathname, consentimiento]);
}

/** Clics en cualquier elemento con data-track="nombre": guarda el nombre y la celda de la cuadrícula 10 × 10 sobre la página. */
export function useRastreoClics() {
  useEffect(() => {
    const alClic = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('[data-track]');
      const id = el?.getAttribute('data-track');
      if (!id) return;
      const ancho = Math.max(1, document.documentElement.scrollWidth, window.innerWidth);
      const alto = Math.max(1, document.documentElement.scrollHeight, window.innerHeight);
      const cx = Math.min(CELDAS - 1, Math.max(0, Math.floor(((e.clientX || 0) / ancho) * CELDAS)));
      const cy = Math.min(CELDAS - 1, Math.max(0, Math.floor((((e.clientY || 0) + window.scrollY) / alto) * CELDAS)));
      clic(id, cx, cy);
    };
    document.addEventListener('click', alClic, true);
    return () => document.removeEventListener('click', alClic, true);
  }, []);
}

/** Registra una búsqueda de texto cuando la persona deja de escribir (con el número de resultados, para saber cuáles salen vacías). */
export function useRastrearBusqueda(texto: string, resultados: number, origen: 'interna' | 'asistente' = 'interna', esperaMs = 900) {
  const ultimo = useRef('');
  const total = useRef(resultados);
  total.current = resultados;
  useEffect(() => {
    const t = texto.trim();
    if (t.length < 3 || t === ultimo.current) return;
    const id = setTimeout(() => { ultimo.current = t; busqueda(t, total.current, origen); }, esperaMs);
    return () => clearTimeout(id);
  }, [texto, origen, esperaMs]);
}
