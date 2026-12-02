// Analítica propia (first-party) de GLOBO: tipos comunes. Nada de datos personales: id de sesión aleatorio, sin IP, sin documento,
// sin texto libre de formularios. Los textos de búsqueda se guardan truncados y sin correos ni números largos (ver anonimizar.ts).

export type TipoEvento = 'vista' | 'busqueda' | 'filtro' | 'descarga' | 'clic' | 'asistente' | 'registro' | 'login' | 'accion' | 'sugerencia';
export const TIPOS_EVENTO: readonly TipoEvento[] = ['vista', 'busqueda', 'filtro', 'descarga', 'clic', 'asistente', 'registro', 'login', 'accion', 'sugerencia'];

export type Dispositivo = 'celular' | 'escritorio';
/** Origen simplificado de la sesión: sin referente (directo), de la propia GLOBO (interno) o de otro sitio (externo). */
export type Origen = 'directo' | 'interno' | 'externo';

export type DatosEvento = Record<string, string | number | boolean>;

export interface EventoUso {
  /** Milisegundos desde 1970. */
  t: number;
  /** Identificador de sesión aleatorio (se borra al cerrar la pestaña). */
  sid: string;
  /** Identificador de visitante aleatorio, solo para contar quién vuelve (se borra a los 12 meses o al rechazar). */
  vid: string;
  tipo: TipoEvento;
  /** Ruta sin parámetros: «/interacciones/:id», nunca «/interacciones/2026-0001?q=…». */
  ruta: string;
  dispositivo: Dispositivo;
  origen: Origen;
  datos: DatosEvento;
  /** true en los eventos sintéticos de demostración. */
  demo?: boolean;
}

export interface FiltroEventos { desde?: number; hasta?: number; tipo?: TipoEvento }

/** Dónde se guardan los eventos. Se puede cambiar por una base de datos real sin tocar el resto (ver README). */
export interface AlmacenEventos {
  registrar(e: EventoUso): void;
  consultar(f?: FiltroEventos): EventoUso[];
  /** Cuenta eventos agrupados por una clave (las que devuelvan null se ignoran). */
  agregar(f: FiltroEventos | undefined, clave: (e: EventoUso) => string | null): Map<string, number>;
  vaciar(): void;
}

/** A dónde se envía cada evento. El local guarda en el navegador; hay adaptadores para Matomo o Plausible autoalojados. */
export interface ProveedorAnalitica { registrar(e: EventoUso): void }

/** Retención de los datos de medición: 12 meses. */
export const RETENCION_MS = 365 * 864e5;
