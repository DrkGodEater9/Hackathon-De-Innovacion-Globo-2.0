// Fuente de datos del asistente. Hay dos implementaciones con la misma interfaz:
// - local.ts: los datos del prototipo (boletín, radar simulado, interacciones sintéticas). No necesita nada externo.
// - supabase.ts: las tablas de Supabase (se actualizan solas con las tareas programadas de supabase/).

import type { Noticia } from '../../src/data/radar.ts';
import type { Interaccion } from '../../src/data/types.ts';
import type { Oferta } from '../../src/lib/oferta.ts';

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

export interface Repositorio {
  nombre: 'local' | 'supabase';
  /** Ofertas del boletín. Los campos dias/estado/cierre se recalculan con la fecha de referencia en las herramientas. */
  ofertas(): Promise<Oferta[]>;
  noticias(): Promise<Noticia[]>;
  interacciones(): Promise<Interaccion[]>;
  /** Registro de uso sin datos personales (no guarda el texto de las preguntas). */
  registrarUso?(r: RegistroUso): Promise<void>;
}
