// Fuente de datos del asistente. Hay dos implementaciones con la misma interfaz:
// - local.ts: los datos del prototipo (boletín, radar simulado, interacciones sintéticas). No necesita nada externo.

import type { Noticia } from '../../src/data/radar.ts';
import type { Interaccion } from '../../src/data/types.ts';
import type { Oferta } from '../../src/lib/oferta.ts';
import type { PerfilInteres } from '../../src/lib/interesReglas.ts';
import type { Hallazgo } from '../../src/lib/vigia.ts';

export interface ConteoInteres { total: number; comentarios: number }

export interface RegistroUso {
  agentes: string[];
  proveedor?: string;
  modelo?: string;
  ms: number;
  herramientas: string[];
  bloqueo?: string;
  conSesion: boolean;
  error?: string;
  tokensEntrada?: number;
  tokensSalida?: number;
}

export interface UsuarioRegistro {
  id: string;
  nombre: string;
  correo: string;
  rol: 'ADMIN' | 'ENLACE_ENTIDAD';
  entidadId: string;
  llaveDocumento: string;
  sal: string;
  claveHash: string;
  activo: boolean;
}

export interface Repositorio {
  nombre: 'local' | 'hojas';
  /** Ofertas del boletín. Los campos dias/estado/cierre se recalculan con la fecha de referencia en las herramientas. */
  ofertas(): Promise<Oferta[]>;
  noticias(): Promise<Noticia[]>;
  interacciones(): Promise<Interaccion[]>;
  /** Hallazgos del Vigía + noticias y ofertas reclasificadas contra el plan (vigentes). */
  hallazgos(hoy: string): Promise<Hallazgo[]>;
  /** Conteo de «Me interesa» por clave de hallazgo (nunca quién marcó). */
  intereses(): Promise<Map<string, ConteoInteres>>;
  /** Registra un interés ciudadano ya confirmado por la persona. Devuelve false si la huella ya votó hoy. */
  registrarInteres?(r: { clave: string; tipo: 'noticia' | 'oferta'; perfil?: PerfilInteres; comentario?: string; huella: string }): Promise<boolean>;
  /** Una interacción por id (null si no existe). */
  interaccionPorId?(id: string): Promise<Interaccion | null>;
  /** Siguiente id AAAA-NNNN del año dado. El llamador debe tener el bloqueo de escritura. */
  siguienteIdInteraccion?(anio: string): Promise<string>;
  /** Crea o reemplaza una interacción y la marca como escrita por una persona (no es de la carga inicial). */
  guardarInteraccion?(i: Interaccion): Promise<void>;
  /** Solo las interacciones que una persona creó o modificó (la carga inicial viaja con la aplicación). */
  interaccionesDeUsuarios?(): Promise<Interaccion[]>;
  /** Busca una cuenta por la llave del documento (ver sesion.ts). */
  usuarioPorLlave?(llave: string): Promise<UsuarioRegistro | null>;
  /** Crea o reemplaza una cuenta por id. El llamador debe tener el bloqueo de escritura. */
  guardarUsuario?(u: UsuarioRegistro): Promise<void>;
  /** Registro de uso sin datos personales (no guarda el texto de las preguntas). */
  registrarUso?(r: RegistroUso): Promise<void>;
}
