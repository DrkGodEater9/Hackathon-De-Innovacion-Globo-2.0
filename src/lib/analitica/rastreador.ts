// Rastreador: único punto por el que pasa toda la medición. Si la persona no aceptó «Solo medición», no hace NADA: no crea ids,
// no guarda eventos, no llama a ningún proveedor.

import { anonimizarBusqueda, anonimizarPregunta, dispositivoDe, origenDe, rutaSinParametros } from './anonimizar';
import { crearAlmacenLocal } from './almacen';
import { CLAVE_ORIGEN, CLAVE_SESION, CLAVE_VISITANTE, leerConsentimiento } from './consentimiento';
import type { DatosEvento, EventoUso, ProveedorAnalitica, TipoEvento } from './tipos';

export const almacenLocal = crearAlmacenLocal();
const proveedorLocal: ProveedorAnalitica = { registrar: (e) => almacenLocal.registrar(e) };
let proveedor: ProveedorAnalitica = proveedorLocal;

/** Cambia a dónde van los eventos (p. ej. Matomo o Plausible autoalojados, ver adaptadores.ts). Sin argumento vuelve al almacén local. */
export function usarProveedor(p?: ProveedorAnalitica) { proveedor = p ?? proveedorLocal; }

/** Texto aleatorio, sin relación con la persona. */
function aleatorio(n = 16): string {
  const bytes = new Uint8Array(n);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < n; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => (b % 36).toString(36)).join('');
}

function idPersistente(almacen: Storage, clave: string, prefijo: string) {
  try {
    let v = almacen.getItem(clave);
    if (!v) { v = prefijo + aleatorio(); almacen.setItem(clave, v); }
    return v;
  } catch { return prefijo + 'sin-almacenamiento'; }
}
const idSesion = () => idPersistente(sessionStorage, CLAVE_SESION, 's');
const idVisitante = () => idPersistente(localStorage, CLAVE_VISITANTE, 'v');
function origenSesion() {
  try {
    let o = sessionStorage.getItem(CLAVE_ORIGEN);
    if (!o) { o = origenDe(document.referrer, location.host); sessionStorage.setItem(CLAVE_ORIGEN, o); }
    return o as EventoUso['origen'];
  } catch { return 'directo' as const; }
}

/** Solo valores simples y cortos: así no se cuela un objeto ni un texto largo por error. */
function limpiar(datos: DatosEvento): DatosEvento {
  const out: DatosEvento = {};
  for (const [k, v] of Object.entries(datos)) {
    if (typeof v === 'string') out[k] = v.slice(0, 120);
    else if (typeof v === 'number' || typeof v === 'boolean') out[k] = v;
  }
  return out;
}

// La ruta vigente la informa el router (useRastreoRuta), así no depende de si la app usa hash o historial.
let rutaVigente: string | null = null;
export const fijarRutaActual = (ruta: string) => { rutaVigente = rutaSinParametros(ruta); };
export const rutaActual = () => rutaVigente ?? rutaSinParametros((typeof location !== 'undefined' ? location.hash || '#/' : '#/').replace(/^#/, ''));

export function registrar(tipo: TipoEvento, datos: DatosEvento = {}, ruta?: string): void {
  if (leerConsentimiento() !== 'medicion') return;
  try {
    proveedor.registrar({
      t: Date.now(), sid: idSesion(), vid: idVisitante(), tipo,
      ruta: rutaSinParametros(ruta ?? rutaActual()), dispositivo: dispositivoDe(window.innerWidth), origen: origenSesion(), datos: limpiar(datos),
    });
  } catch { /* la medición nunca debe romper la página */ }
}

// ---- Atajos por tipo de evento ----
export const vista = (ruta: string) => registrar('vista', {}, ruta);
export const busqueda = (texto: string, resultados: number, origen: 'interna' | 'asistente' = 'interna') => {
  const t = anonimizarBusqueda(texto);
  if (t) registrar('busqueda', { texto: t, resultados, origen });
};
export const filtro = (faceta: string, valor?: string) => registrar('filtro', valor ? { faceta, valor } : { faceta });
export const descarga = (recurso: string, formato: string) => registrar('descarga', { recurso, formato });
export const clic = (id: string, cx: number, cy: number) => registrar('clic', { id, cx, cy });
export const preguntaAsistente = (pregunta: string, entendio: boolean, region?: string, tema?: string) =>
  registrar('asistente', { pregunta: anonimizarPregunta(pregunta), entendio, ...(region ? { region } : {}), ...(tema ? { tema } : {}) });
export const accion = (nombre: string) => registrar('accion', { nombre });
export const inicioSesion = (perfil: string) => registrar('login', { perfil });
export const registroUsuario = (tipo: string) => registrar('registro', { tipo });
export const sugerencia = (tipo: string) => registrar('sugerencia', { tipo });
