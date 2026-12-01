// Trazabilidad pública: sin sesión se muestra el rol y la entidad que hizo cada cambio, nunca el nombre de la persona
// (Ley 1581 de 2012). Con sesión se mantiene el nombre, como en el resto del módulo interno.

import { entidadPorId } from '../data/catalogos';
import { ROLES, type EventoHistorial, type Interaccion } from '../data/types';

/** Entidad de la Consejería Distrital de Relaciones Internacionales en el catálogo. */
const ENTIDAD_CONSEJERIA = 'EN-01';

export function actorPublico(h: EventoHistorial, i: Pick<Interaccion, 'entidadId'>) {
  const rol = h.rol ? ROLES[h.rol].nombre : 'Funcionario del Distrito';
  // Los eventos nuevos guardan la entidad; en los anteriores se deduce del rol.
  const entidadId = h.entidadId ?? (h.rol === 'ENLACE_ENTIDAD' ? i.entidadId : h.rol ? ENTIDAD_CONSEJERIA : undefined);
  return { rol, entidad: entidadId ? entidadPorId.get(entidadId)?.nombre : undefined };
}
