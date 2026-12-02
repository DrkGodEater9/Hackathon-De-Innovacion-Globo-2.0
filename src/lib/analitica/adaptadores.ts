// Adaptadores para cambiar la medición propia por Matomo o Plausible AUTOALOJADOS (que no envían datos a terceros).
// No se carga ningún script por defecto: primero se instala la herramienta en un servidor propio y se agrega su script al index.html.
// Luego, al iniciar la app:   usarProveedor(proveedorCompuesto(proveedorLocal(), proveedorMatomo()))   (ver README).

import { almacenLocal } from './rastreador';
import type { EventoUso, ProveedorAnalitica } from './tipos';

type Cola = unknown[][];
type FnPlausible = (nombre: string, opciones?: { u?: string; props?: Record<string, string | number | boolean> }) => void;

const detalle = (e: EventoUso) => String(e.datos.id ?? e.datos.recurso ?? e.datos.faceta ?? e.datos.nombre ?? e.datos.texto ?? e.datos.tipo ?? '');

/** Matomo: usa la cola global `_paq`. */
export function proveedorMatomo(paq: Cola = ((globalThis as { _paq?: Cola })._paq ??= [])): ProveedorAnalitica {
  return {
    registrar(e) {
      if (e.tipo === 'vista') { paq.push(['setCustomUrl', e.ruta]); paq.push(['trackPageView']); return; }
      if (e.tipo === 'busqueda') { paq.push(['trackSiteSearch', String(e.datos.texto ?? ''), false, Number(e.datos.resultados ?? 0)]); return; }
      paq.push(['trackEvent', e.tipo, detalle(e), e.ruta]);
    },
  };
}

/** Plausible: usa la función global `plausible`. */
export function proveedorPlausible(plausible: FnPlausible | undefined = (globalThis as { plausible?: FnPlausible }).plausible): ProveedorAnalitica {
  return {
    registrar(e) {
      if (!plausible) return;
      if (e.tipo === 'vista') { plausible('pageview', { u: e.ruta }); return; }
      plausible(e.tipo, { props: { ruta: e.ruta, dispositivo: e.dispositivo, ...e.datos } });
    },
  };
}

/** El almacén local actual como proveedor (para combinarlo con otro). */
export const proveedorLocal = (): ProveedorAnalitica => ({ registrar: (e) => almacenLocal.registrar(e) });

/** Envía cada evento a varios proveedores a la vez. Si uno falla, los demás siguen. */
export function proveedorCompuesto(...proveedores: ProveedorAnalitica[]): ProveedorAnalitica {
  return { registrar(e) { for (const p of proveedores) { try { p.registrar(e); } catch { /* uno que falla no tumba a los demás */ } } } };
}
