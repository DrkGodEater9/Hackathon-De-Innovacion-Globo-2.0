// Sesión del backend: token firmado con HMAC-SHA256 y funciones de contraseña. Lógica pura, sin servicios de Google:
// el HMAC y el SHA-256 se inyectan (en Apps Script: Utilities.computeHmacSha256Signature / computeDigest), así se prueba en Node.
//
// Token = <JSON de las reclamaciones, con encodeURIComponent>.<firma HMAC en hexadecimal>
// No usa base64 a propósito: Apps Script no tiene btoa ni Buffer, y el token viaja dentro de un cuerpo JSON.

export type RolSesion = 'ADMIN' | 'ENLACE_ENTIDAD';
export const ROLES_SESION: readonly RolSesion[] = ['ADMIN', 'ENLACE_ENTIDAD'];

export interface Reclamaciones {
  /** id del usuario */
  sub: string;
  rol: RolSesion;
  /** entidad a la que pertenece */
  ent: string;
  /** nombre para mostrar (queda en el historial de lo que haga) */
  nom: string;
  /** vencimiento, en milisegundos desde 1970 */
  exp: number;
}

export type Hmac = (mensaje: string, secreto: string) => string;

/** Comparación sin salida temprana, para no filtrar firmas ni claves por tiempos de respuesta. */
export function iguales(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

export function firmarToken(r: Reclamaciones, secreto: string, hmac: Hmac): string {
  const carga = encodeURIComponent(JSON.stringify(r));
  return `${carga}.${hmac(carga, secreto)}`;
}

/** Devuelve las reclamaciones si la firma es válida y el token no venció; si no, null (sin decir por qué). */
export function verificarToken(token: unknown, secreto: string, hmac: Hmac, ahora: number): Reclamaciones | null {
  if (typeof token !== 'string' || token.length > 2000 || !secreto) return null;
  const i = token.lastIndexOf('.');
  if (i <= 0) return null;
  const carga = token.slice(0, i);
  if (!iguales(token.slice(i + 1), hmac(carga, secreto))) return null;
  try {
    const r = JSON.parse(decodeURIComponent(carga)) as Partial<Reclamaciones>;
    if (typeof r.sub !== 'string' || typeof r.ent !== 'string' || typeof r.nom !== 'string' || typeof r.exp !== 'number' || !ROLES_SESION.includes(r.rol as RolSesion)) return null;
    if (r.exp <= ahora) return null;
    return r as Reclamaciones;
  } catch {
    return null;
  }
}

/** Distingue «token vencido» de «token inválido» para que el navegador pueda pedir iniciar sesión de nuevo. */
export function tokenVencido(token: unknown, secreto: string, hmac: Hmac, ahora: number): boolean {
  if (typeof token !== 'string') return false;
  const i = token.lastIndexOf('.');
  if (i <= 0 || !secreto || !iguales(token.slice(i + 1), hmac(token.slice(0, i), secreto))) return false;
  try {
    const r = JSON.parse(decodeURIComponent(token.slice(0, i))) as Partial<Reclamaciones>;
    return typeof r.exp === 'number' && r.exp <= ahora;
  } catch {
    return false;
  }
}

// ---------- Contraseñas ----------

export const TIPOS_DOCUMENTO = ['Cédula de ciudadanía', 'Cédula de extranjería', 'Pasaporte'] as const;
export const CLAVE_MIN = 10;

/** Llave de búsqueda del usuario: el documento no se guarda en claro en la hoja. */
export const llaveDocumento = (sha256: (t: string) => string, secreto: string, tipo: string, documento: string) =>
  sha256(`${secreto}|doc|${tipo}|${documento.trim().toUpperCase()}`);

/** Hash de la clave con la sal propia de cada usuario. */
export const hashClave = (sha256: (t: string) => string, sal: string, clave: string) => sha256(`${sal}|clave|${clave}`);
