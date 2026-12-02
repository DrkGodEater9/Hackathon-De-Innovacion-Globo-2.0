// Reglas de permisos del prototipo: funciones puras, sin React ni almacenamiento (por eso se pueden probar).
// Hay dos perfiles de sesión:
//   - FUNCIONARIO (rol ENLACE_ENTIDAD): registra y envía a revisión las interacciones de SU entidad.
//   - ADMIN: además revisa (devuelve / valida), aprueba y gestiona catálogos, usuarios y el Vigía.
// OJO: en el prototipo estas reglas se aplican en el navegador. En producción las debe aplicar el backend.

import type { EstadoFlujo } from '../data/catalogos';
import type { Interaccion, Usuario } from '../data/types';

export type Accion = 'ENVIAR' | 'DEVOLVER' | 'VALIDAR' | 'APROBAR';

export const esAdmin = (u: Usuario | null): boolean => u?.rol === 'ADMIN';

const EDITABLES: EstadoFlujo[] = ['BORRADOR', 'DEVUELTA'];

/** A qué estado lleva cada paso del flujo y qué queda escrito en el historial. */
export const TRANSICION: Record<Accion, { destino: EstadoFlujo; texto: string }> = {
  ENVIAR: { destino: 'REVISION_CDRI', texto: 'Envió a revisión de la Consejería' },
  DEVOLVER: { destino: 'DEVUELTA', texto: 'Devolvió con observaciones' },
  VALIDAR: { destino: 'REVISION_ADMIN', texto: 'Validó y envió al administrador' },
  APROBAR: { destino: 'APROBADA', texto: 'Aprobó la interacción' },
};

/** ¿Puede esta persona modificar la interacción? El funcionario solo las de su entidad y mientras no estén en revisión. */
export function puedeEditar(i: Interaccion, u: Usuario | null): boolean {
  if (!u) return false;
  if (u.rol === 'ADMIN') return i.flujo !== 'APROBADA';
  return i.entidadId === u.entidadId && EDITABLES.includes(i.flujo);
}

/** Pasos del flujo de aprobación que esta persona puede dar sobre la interacción. */
export function accionesDisponibles(i: Interaccion, u: Usuario | null): Accion[] {
  if (!u) return [];
  const admin = u.rol === 'ADMIN';
  switch (i.flujo) {
    case 'BORRADOR':
    case 'DEVUELTA':
      return admin || i.entidadId === u.entidadId ? ['ENVIAR'] : [];
    case 'REVISION_CDRI':
      return admin ? ['DEVOLVER', 'VALIDAR'] : [];
    case 'REVISION_ADMIN':
      return admin ? ['DEVOLVER', 'APROBAR'] : [];
    default:
      return [];
  }
}

/** Secciones internas: el funcionario no ve administración ni el Vigía (la bandeja decide qué entra al sistema). */
export const puedeAdministrar = (u: Usuario | null): boolean => esAdmin(u);
export const puedeUsarVigia = (u: Usuario | null): boolean => esAdmin(u);
/** El buzón de sugerencias (con correos y textos de la ciudadanía) lo ven la Consejería y el administrador. */
export const puedeVerBuzon = (u: Usuario | null): boolean => u?.rol === 'ADMIN' || u?.rol === 'ENLACE_CDRI';
