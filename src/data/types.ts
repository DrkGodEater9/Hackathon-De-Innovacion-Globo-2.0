import type { EstadoFlujo } from './catalogos';

export type Rol = 'ENLACE_ENTIDAD' | 'ENLACE_CDRI' | 'ADMIN';

export const ROLES: Record<Rol, { nombre: string; descripcion: string }> = {
  ENLACE_ENTIDAD: {
    nombre: 'Enlace de entidad distrital',
    descripcion: 'Registra y actualiza las interacciones de su entidad y las envía a revisión.',
  },
  ENLACE_CDRI: {
    nombre: 'Enlace de la Consejería (CDRI)',
    descripcion: 'Revisa las interacciones, las devuelve con observaciones o las valida y envía al administrador.',
  },
  ADMIN: {
    nombre: 'Administrador',
    descripcion: 'Aprueba las interacciones y gestiona catálogos, usuarios y roles.',
  },
};

export interface Usuario {
  id: string;
  nombre: string;
  correo: string;
  rol: Rol;
  entidadId: string;
  activo: boolean;
}

export interface AporteAliado {
  aliadoId: string;
  aporteNoMonetario: string;
  moneda: string; // código de MONEDAS
  valor: number; // en la moneda indicada
}

export interface EventoHistorial {
  fecha: string; // ISO
  usuario: string;
  rol?: Rol;
  /** Entidad de quien hizo el cambio (la trazabilidad pública muestra rol y entidad, no el nombre). */
  entidadId?: string;
  accion: string;
  comentario?: string;
}

export interface Interaccion {
  id: string; // AAAA-NNNN
  fechaRegistro: string; // ISO yyyy-mm-dd
  entidadId: string;
  entidadesSecundarias: string[];
  acompanamientoCDRI: boolean;
  aliados: AporteAliado[];
  tipoAccion: string;
  tipoColaboracion: string;
  nombre: string;
  descripcion: string;
  esAplicacion: boolean;
  tipoInstrumento: string;
  estado: string;
  formalizacion: string;
  fechaInicio: string;
  fechaFin: string;
  objetivoPDD: string;
  programa: string;
  politica: string;
  ods: string;
  avance: string;
  flujo: EstadoFlujo;
  historial: EventoHistorial[];
  /** Si nació de un hallazgo del Vigía (para medir cuánto de lo encontrado termina en relación real). */
  origen?: { tipo: 'hallazgo'; id: string };
}
