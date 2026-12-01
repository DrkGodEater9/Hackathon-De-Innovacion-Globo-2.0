import type { Interaccion } from '../../src/data/types.ts';
import type { ContextoPagina, EnlaceChat, Tarjeta } from '../../src/lib/chatTipos.ts';
import type { Repositorio } from '../repositorio/tipos.ts';

export interface CtxHerramienta {
  repo: Repositorio;
  /** Fecha de referencia AAAA-MM-DD. */
  hoy: string;
  sesion: boolean;
  contexto: ContextoPagina;
  /** Interacción enviada por el navegador (si la persona la tiene abierta y el servidor no la conoce). */
  interaccionContexto?: Interaccion;
}

export interface ResultadoHerramienta {
  /** Lo que lee el modelo (compacto). */
  datos: unknown;
  /** Lo que ve la persona: tarjetas armadas con datos reales, nunca escritas por el modelo. */
  tarjetas?: Tarjeta[];
  enlaces?: EnlaceChat[];
}

export interface Herramienta {
  nombre: string;
  descripcion: string;
  /** Esquema JSON de los argumentos. */
  parametros: Record<string, unknown>;
  /** 'sesion' = solo se ofrece al modelo si la persona inició sesión. */
  acceso: 'publico' | 'sesion';
  ejecutar(args: Record<string, unknown>, ctx: CtxHerramienta): Promise<ResultadoHerramienta>;
}

export const objeto = (properties: Record<string, unknown>, required: string[] = []) => ({ type: 'object', properties, required, additionalProperties: false });
export const listaDe = (descripcion: string, valores?: readonly string[]) => ({ type: 'array', description: descripcion, items: valores ? { type: 'string', enum: [...valores] } : { type: 'string' } });
