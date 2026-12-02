// Buzón de sugerencias. Lógica pura + un almacén local de DEMOSTRACIÓN (localStorage): en producción los mensajes irían a una base de datos
// de la Consejería (son datos personales: nombre en el texto, correo opcional) y el radicado lo asignaría el sistema de gestión documental.
// Los mensajes NO se envían a ningún servidor ni se miden: la analítica solo cuenta cuántos llegan y de qué tipo.

export const TIPOS_SUGERENCIA = ['Sugerencia', 'Error en un dato', 'Solicitud de información'] as const;
export type TipoSugerencia = (typeof TIPOS_SUGERENCIA)[number];
export const ESTADOS_SUGERENCIA = ['Nuevo', 'En revisión', 'Respondido'] as const;
export type EstadoSugerencia = (typeof ESTADOS_SUGERENCIA)[number];

export const MIN_MENSAJE = 10;
export const MAX_MENSAJE = 1000;
/** Antispam: como máximo 3 mensajes por sesión (por pestaña) cada hora, además del campo trampa. */
export const MAX_ENVIOS_SESION = 3;
export const VENTANA_ENVIOS_MS = 3_600_000;

export interface Sugerencia {
  radicado: string;
  creada: string; // ISO
  tipo: TipoSugerencia;
  mensaje: string;
  correo?: string;
  estado: EstadoSugerencia;
  /** true en los mensajes de ejemplo que se muestran en la vista interna. */
  demo?: boolean;
}

export interface EntradaSugerencia { tipo: string; mensaje: string; correo: string; acepta: boolean }
export type ErroresSugerencia = Partial<Record<keyof EntradaSugerencia, string>>;

const RE_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const correoValido = (c: string) => RE_CORREO.test(c.trim());

export function validarSugerencia(e: EntradaSugerencia): ErroresSugerencia {
  const err: ErroresSugerencia = {};
  if (!(TIPOS_SUGERENCIA as readonly string[]).includes(e.tipo)) err.tipo = 'Selecciona el tipo de mensaje.';
  const n = e.mensaje.trim().length;
  if (n < MIN_MENSAJE) err.mensaje = `Escribe tu mensaje con al menos ${MIN_MENSAJE} caracteres.`;
  else if (n > MAX_MENSAJE) err.mensaje = `El mensaje puede tener hasta ${MAX_MENSAJE} caracteres.`;
  if (e.correo.trim() && !correoValido(e.correo)) err.correo = 'Escribe un correo válido, por ejemplo nombre@ejemplo.com, o déjalo en blanco.';
  if (!e.acepta) err.acepta = 'Debes aceptar el aviso de privacidad para enviar el mensaje.';
  return err;
}

// ---------- Almacén (demostración) ----------

export const CLAVE_BUZON = 'globo2.buzon.v1';
export const CLAVE_CONTADOR = 'globo2.buzon.radicado';
export const CLAVE_ENVIOS = 'globo2.buzon.envios';

export interface AlmacenBuzon {
  agregar(s: Omit<Sugerencia, 'radicado' | 'estado' | 'creada'>, ahora?: Date): Sugerencia;
  listar(): Sugerencia[];
  cambiarEstado(radicado: string, estado: EstadoSugerencia): boolean;
}

const leer = <T>(almacen: Storage, clave: string, defecto: T): T => { try { const v = almacen.getItem(clave); return v ? (JSON.parse(v) as T) : defecto; } catch { return defecto; } };
const escribir = (almacen: Storage, clave: string, valor: unknown) => { try { almacen.setItem(clave, JSON.stringify(valor)); } catch { /* sin almacenamiento */ } };

/** Mensajes de ejemplo (deterministas) para que la vista interna no salga vacía en la demo. */
export const SUGERENCIAS_DEMO: Sugerencia[] = [
  { radicado: 'BUZ-2026-D00001', creada: '2026-11-27T14:20:00', tipo: 'Error en un dato', mensaje: 'La ficha de una interacción de movilidad con Japón muestra el año 2024, pero el memorando se firmó en 2025.', estado: 'Nuevo', demo: true },
  { radicado: 'BUZ-2026-D00002', creada: '2026-11-25T09:05:00', tipo: 'Sugerencia', mensaje: 'Sería útil poder descargar el mapa por país como imagen para usarlo en presentaciones.', estado: 'En revisión', demo: true },
  { radicado: 'BUZ-2026-D00003', creada: '2026-11-22T16:40:00', tipo: 'Solicitud de información', mensaje: 'Quisiera saber cuántos instrumentos de cooperación con Europa siguen sin firmar y desde cuándo.', estado: 'Respondido', demo: true },
  { radicado: 'BUZ-2026-D00004', creada: '2026-11-20T11:15:00', tipo: 'Sugerencia', mensaje: 'Agreguen un filtro por tipo de aliado (universidades, empresas, ONG) en la página de oportunidades.', estado: 'Nuevo', demo: true },
  { radicado: 'BUZ-2026-D00005', creada: '2026-11-18T08:30:00', tipo: 'Error en un dato', mensaje: 'El enlace de una convocatoria del boletín lleva a una página que ya no existe.', estado: 'En revisión', demo: true },
  { radicado: 'BUZ-2026-D00006', creada: '2026-11-12T17:55:00', tipo: 'Solicitud de información', mensaje: 'Necesito el diccionario de datos del conjunto de interacciones para un trabajo de grado.', estado: 'Respondido', demo: true },
];
const CLAVE_ESTADOS_DEMO = 'globo2.buzon.estados-demo';

/** Almacén local: guarda los mensajes nuevos y los estados que se cambien en los de ejemplo. */
export function crearAlmacenBuzon(almacen: Storage = localStorage, ahora: () => Date = () => new Date()): AlmacenBuzon {
  const propios = () => leer<Sugerencia[]>(almacen, CLAVE_BUZON, []);
  const estadosDemo = () => leer<Record<string, EstadoSugerencia>>(almacen, CLAVE_ESTADOS_DEMO, {});
  return {
    agregar(s, fecha = ahora()) {
      const n = leer<number>(almacen, CLAVE_CONTADOR, 0) + 1;
      escribir(almacen, CLAVE_CONTADOR, n);
      const nueva: Sugerencia = { ...s, radicado: `BUZ-${fecha.getFullYear()}-${String(n).padStart(6, '0')}`, estado: 'Nuevo', creada: fecha.toISOString().slice(0, 19) };
      escribir(almacen, CLAVE_BUZON, [...propios(), nueva]);
      return nueva;
    },
    listar() {
      const cambios = estadosDemo();
      return [...propios(), ...SUGERENCIAS_DEMO.map((d) => ({ ...d, estado: cambios[d.radicado] ?? d.estado }))].sort((a, b) => b.creada.localeCompare(a.creada));
    },
    cambiarEstado(radicado, estado) {
      const l = propios();
      const i = l.findIndex((x) => x.radicado === radicado);
      if (i >= 0) { l[i] = { ...l[i], estado }; escribir(almacen, CLAVE_BUZON, l); return true; }
      if (SUGERENCIAS_DEMO.some((d) => d.radicado === radicado)) { escribir(almacen, CLAVE_ESTADOS_DEMO, { ...estadosDemo(), [radicado]: estado }); return true; }
      return false;
    },
  };
}

// ---------- Antispam ----------

/** ¿Todavía puede enviar esta sesión? Cuenta los envíos de la última hora en sessionStorage. */
export function puedeEnviar(almacen: Storage = sessionStorage, ahora = Date.now()): { permitido: boolean; restantes: number } {
  const recientes = leer<number[]>(almacen, CLAVE_ENVIOS, []).filter((t) => ahora - t < VENTANA_ENVIOS_MS);
  return { permitido: recientes.length < MAX_ENVIOS_SESION, restantes: Math.max(0, MAX_ENVIOS_SESION - recientes.length) };
}
export function anotarEnvio(almacen: Storage = sessionStorage, ahora = Date.now()) {
  escribir(almacen, CLAVE_ENVIOS, [...leer<number[]>(almacen, CLAVE_ENVIOS, []).filter((t) => ahora - t < VENTANA_ENVIOS_MS), ahora]);
}

export type ResultadoEnvio =
  | { ok: true; sugerencia: Sugerencia }
  | { ok: false; motivo: 'invalido'; errores: ErroresSugerencia }
  | { ok: false; motivo: 'limite' };

/**
 * Envía un mensaje: valida, aplica el antispam y lo guarda. Si el campo trampa («sitio_web», invisible para las personas) viene
 * lleno, parece un envío exitoso pero no se guarda nada ni se cuenta (así el robot no aprende que fue descartado).
 */
export function enviarSugerencia(
  e: EntradaSugerencia & { trampa?: string },
  deps: { almacen?: AlmacenBuzon; sesion?: Storage; ahora?: () => Date } = {},
): ResultadoEnvio & { descartada?: boolean } {
  const errores = validarSugerencia(e);
  if (Object.keys(errores).length) return { ok: false, motivo: 'invalido', errores };
  if (e.trampa && e.trampa.trim()) {
    const ahora = (deps.ahora ?? (() => new Date()))();
    return { ok: true, descartada: true, sugerencia: { radicado: `BUZ-${ahora.getFullYear()}-${String(Math.floor(ahora.getTime() % 999_999)).padStart(6, '0')}`, creada: ahora.toISOString().slice(0, 19), tipo: e.tipo as TipoSugerencia, mensaje: '', estado: 'Nuevo' } };
  }
  const sesion = deps.sesion ?? sessionStorage;
  if (!puedeEnviar(sesion).permitido) return { ok: false, motivo: 'limite' };
  const sugerencia = (deps.almacen ?? crearAlmacenBuzon(undefined, deps.ahora)).agregar({ tipo: e.tipo as TipoSugerencia, mensaje: e.mensaje.trim(), correo: e.correo.trim() || undefined }, (deps.ahora ?? (() => new Date()))());
  anotarEnvio(sesion);
  return { ok: true, sugerencia };
}
