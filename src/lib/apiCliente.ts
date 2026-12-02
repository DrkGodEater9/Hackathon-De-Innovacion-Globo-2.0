// Cliente del backend (Google Apps Script). La URL es la de la aplicación web desplegada (…/exec) y va en VITE_API_URL.
//
// Apps Script no deja poner encabezados CORS propios, pero responde a peticiones «simples»: por eso el POST va con
// Content-Type text/plain (el JSON viaja en el cuerpo) y SIN otros encabezados (ni Authorization), lo que evita el preflight.
// Además no puede devolver códigos HTTP: el código viaja en el cuerpo (`estado`). Aquí se unifican las dos cosas.
//
// En desarrollo, sin VITE_API_URL, se usa "/api/chat": Vite lo redirige al servidor local (npm run agente).
// Sin ninguna de las dos, la página funciona sola: el asistente responde por reglas y los datos son los del prototipo.

export const URL_API: string | undefined = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? '/api/chat' : undefined);
export const apiConfigurada = () => !!URL_API;
/** true solo con el backend real (Apps Script): en desarrollo el proxy local no atiende «Me interesa». */
export const apiRemota = !!import.meta.env.VITE_API_URL;

export interface RespuestaApi {
  /** Código de estado: el del cuerpo (Apps Script) o el HTTP (servidor local). */
  estado: number;
  datos: Record<string, unknown>;
}

const LS_ANONIMO = 'globo2.navegador';

// Token de sesión emitido por el backend: se adjunta solo a cada petición. Lo fija el almacén al iniciar o cerrar sesión.
let tokenSesion: string | null = null;
let alExpirar: (() => void) | null = null;
export const fijarTokenSesion = (t: string | null) => { tokenSesion = t; };
/** El almacén registra qué hacer cuando el backend dice que la sesión venció o el token no sirve (cerrar la sesión). */
export const alExpirarSesion = (f: (() => void) | null) => { alExpirar = f; };

/**
 * Identificador anónimo del navegador: un texto al azar guardado en localStorage. No identifica a nadie. Sirve para el límite
 * blando de uso y para la huella diaria de «Me interesa» (el servidor guarda un hash con una sal secreta, no este valor).
 */
export function idAnonimo(): string {
  try {
    let id = localStorage.getItem(LS_ANONIMO);
    if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
      id = Math.random().toString(36).slice(2) + Date.now().toString(36);
      localStorage.setItem(LS_ANONIMO, id);
    }
    return id;
  } catch {
    return 'sin-almacenamiento';
  }
}

/**
 * POST al backend. Lanza si no hay conexión o se agota el tiempo; el llamador decide el respaldo.
 * `fetch` sigue la redirección de Apps Script (/exec responde con un 302 a script.googleusercontent.com).
 */
export async function llamarApi(cuerpo: Record<string, unknown>, tiempoMs = 45_000): Promise<RespuestaApi> {
  if (!URL_API) throw new Error('Sin VITE_API_URL');
  const ctrl = new AbortController();
  const reloj = setTimeout(() => ctrl.abort(), tiempoMs);
  try {
    const r = await fetch(URL_API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ ...cuerpo, anonimo: idAnonimo(), ...(tokenSesion && cuerpo.token === undefined ? { token: tokenSesion } : {}) }),
      signal: ctrl.signal,
    });
    const datos = ((await r.json().catch(() => ({}))) ?? {}) as Record<string, unknown>;
    if (tokenSesion && (datos.error === 'sesion_expirada' || datos.error === 'token_invalido')) alExpirar?.();
    return { estado: typeof datos.estado === 'number' ? datos.estado : r.status, datos };
  } finally {
    clearTimeout(reloj);
  }
}
