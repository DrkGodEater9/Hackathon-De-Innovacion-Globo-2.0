// Estado del Vigía en modo local (sin Supabase): intereses ciudadanos y decisiones de la bandeja.
// Se guarda en el navegador igual que los cambios de interacciones. En producción:
//   - intereses → acción `interes` de la aplicación web de Apps Script (pestaña `intereses` de la hoja; los comentarios solo los leen funcionarios)
//   - revisión   → columnas estado_revision de noticias/ofertas + pestaña hallazgos_historial

import { useSyncExternalStore } from 'react';
import { HOY } from '../data/radar';
import { INTERESES_SIMULADOS } from '../data/vigia';
import { apiRemota, idAnonimo, llamarApi } from '../lib/apiCliente';
import { huellaDiaria, revisarComentario, type PerfilInteres } from '../lib/interesReglas';

export type EstadoRevision = 'sin_revisar' | 'revisado' | 'descartado' | 'convertido';
export interface EventoHallazgo { fecha: string; accion: string; comentario?: string; usuario: string }
export interface Revision {
  estado: EstadoRevision;
  motivo?: string;
  entidadId?: string;
  publicado?: boolean;
  interaccionId?: string;
  historial: EventoHallazgo[];
}
interface RegistroInteres { perfil?: PerfilInteres; comentario?: string; dia: string; huella: string }
interface EstadoVigia { intereses: Record<string, RegistroInteres[]>; revision: Record<string, Revision> }

const LS = 'globo2.vigia.v1';

function leer(): EstadoVigia {
  try {
    const v = JSON.parse(localStorage.getItem(LS) ?? 'null');
    if (v && typeof v === 'object') return { intereses: v.intereses ?? {}, revision: v.revision ?? {} };
  } catch { /* sin almacenamiento */ }
  return { intereses: {}, revision: {} };
}
let estado: EstadoVigia = typeof localStorage === 'undefined' ? { intereses: {}, revision: {} } : leer();
const oyentes = new Set<() => void>();
function cambiar(fn: (e: EstadoVigia) => EstadoVigia) {
  estado = fn(estado);
  try { localStorage.setItem(LS, JSON.stringify(estado)); } catch { /* se sigue en memoria */ }
  oyentes.forEach((o) => o());
}
const suscribir = (o: () => void) => { oyentes.add(o); return () => oyentes.delete(o); };

/** Día de hoy en Bogotá (la huella cambia cada día). */
const diaHoy = () => new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);

export interface ResumenInteres { total: number; porPerfil: Record<string, number>; comentarios: string[]; propio: boolean }

export function resumenInteres(e: EstadoVigia, clave: string): ResumenInteres {
  const base = INTERESES_SIMULADOS[clave];
  const locales = e.intereses[clave] ?? [];
  const porPerfil: Record<string, number> = { ...(base?.porPerfil ?? {}) };
  for (const r of locales) if (r.perfil) porPerfil[r.perfil] = (porPerfil[r.perfil] ?? 0) + 1;
  const huella = huellaDiaria(idAnonimo(), diaHoy(), 'demo-local');
  return {
    total: (base?.total ?? 0) + locales.length,
    porPerfil,
    comentarios: [...(base?.comentarios ?? []), ...locales.map((r) => r.comentario).filter((c): c is string => !!c)],
    propio: locales.some((r) => r.huella === huella),
  };
}

/**
 * Registra «Me interesa». Un voto por hallazgo, por navegador y por día. Devuelve el error o null.
 * Con el backend configurado (VITE_API_URL) se registra allí primero: el servidor aplica el límite de uso, el guardián del comentario
 * y un voto por persona y día. Si no hay conexión o el backend no está listo, el interés queda solo en este navegador.
 */
export async function registrarInteres(clave: string, perfil?: PerfilInteres, comentario?: string, tipo: 'noticia' | 'oferta' = 'oferta'): Promise<string | null> {
  const problema = revisarComentario(comentario);
  if (problema) return problema;
  const dia = diaHoy();
  const huella = huellaDiaria(idAnonimo(), dia, 'demo-local');
  if ((estado.intereses[clave] ?? []).some((r) => r.huella === huella)) return 'Ya marcaste tu interés hoy en esta publicación.';
  if (apiRemota) {
    try {
      const r = await llamarApi({ accion: 'interes', tipo, id: clave, perfil, comentario: comentario?.trim() || undefined }, 15_000);
      const mensaje = typeof r.datos.mensaje === 'string' ? r.datos.mensaje : 'No pudimos registrar tu interés. Inténtalo más tarde.';
      if ([400, 422, 429].includes(r.estado)) return mensaje;
      if (r.estado === 200 && r.datos.registrado === false) return 'Ya marcaste tu interés hoy en esta publicación.';
    } catch {
      /* sin conexión: queda en este navegador */
    }
  }
  cambiar((e) => ({ ...e, intereses: { ...e.intereses, [clave]: [...(e.intereses[clave] ?? []), { perfil, comentario: comentario?.trim() || undefined, dia, huella }] } }));
  return null;
}

const revisionVacia = (): Revision => ({ estado: 'sin_revisar', historial: [] });
export const revisionDe = (e: EstadoVigia, clave: string) => e.revision[clave] ?? revisionVacia();

/** Acción de la bandeja: queda en la trazabilidad del hallazgo. */
export function accionHallazgo(clave: string, cambio: Partial<Omit<Revision, 'historial'>>, accion: string, usuario: string, comentario?: string) {
  cambiar((e) => {
    const r = e.revision[clave] ?? revisionVacia();
    return { ...e, revision: { ...e.revision, [clave]: { ...r, ...cambio, historial: [...r.historial, { fecha: new Date().toISOString(), accion, comentario, usuario }] } } };
  });
}

/** Borra los intereses y decisiones locales (desde Catálogos → restablecer datos de demostración). */
export const reiniciarVigia = () => cambiar(() => ({ intereses: {}, revision: {} }));

export function useVigiaEstado() {
  return useSyncExternalStore(suscribir, () => estado, () => estado);
}

export { HOY };
