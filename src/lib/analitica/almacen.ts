// Almacenes de eventos. El del prototipo guarda en el navegador (localStorage); para producción se reemplaza por una base de datos
// implementando AlmacenEventos (o se envían los eventos a Matomo o Plausible con un ProveedorAnalitica: ver adaptadores.ts).

import { CLAVE_EVENTOS } from './consentimiento';
import { RETENCION_MS, type AlmacenEventos, type EventoUso, type FiltroEventos } from './tipos';

const cumple = (e: EventoUso, f?: FiltroEventos) => !f || ((f.desde === undefined || e.t >= f.desde) && (f.hasta === undefined || e.t <= f.hasta) && (!f.tipo || e.tipo === f.tipo));

function sobreLista(leer: () => EventoUso[], escribir: (l: EventoUso[]) => void): AlmacenEventos {
  return {
    registrar(e) { const l = leer(); l.push(e); escribir(l); },
    consultar: (f) => leer().filter((e) => cumple(e, f)),
    agregar(f, clave) {
      const m = new Map<string, number>();
      for (const e of leer()) if (cumple(e, f)) { const k = clave(e); if (k !== null) m.set(k, (m.get(k) ?? 0) + 1); }
      return m;
    },
    vaciar: () => escribir([]),
  };
}

export const MAX_EVENTOS_LOCALES = 20_000;

/** Almacén local: conserva 12 meses y como máximo 20.000 eventos (borra los más antiguos). */
export function crearAlmacenLocal(opciones: { clave?: string; max?: number; retencionMs?: number; ahora?: () => number } = {}): AlmacenEventos {
  const { clave = CLAVE_EVENTOS, max = MAX_EVENTOS_LOCALES, retencionMs = RETENCION_MS, ahora = Date.now } = opciones;
  const leer = (): EventoUso[] => {
    try {
      const l = JSON.parse(localStorage.getItem(clave) ?? '[]') as EventoUso[];
      const limite = ahora() - retencionMs;
      return Array.isArray(l) ? l.filter((e) => e && typeof e.t === 'number' && e.t >= limite) : [];
    } catch { return []; }
  };
  const escribir = (l: EventoUso[]) => {
    try { localStorage.setItem(clave, JSON.stringify(l.length > max ? l.slice(l.length - max) : l)); } catch { /* sin espacio o sin almacenamiento: se pierde el evento, no la página */ }
  };
  return sobreLista(leer, escribir);
}

/** Almacén en memoria, para pruebas. */
export function crearAlmacenMemoria(): AlmacenEventos & { todos: EventoUso[] } {
  const lista: EventoUso[] = [];
  const a = sobreLista(() => lista, (l) => { const copia = [...l]; lista.length = 0; lista.push(...copia); });
  return Object.assign(a, { todos: lista });
}
