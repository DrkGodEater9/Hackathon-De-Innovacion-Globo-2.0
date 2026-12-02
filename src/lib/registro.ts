// Registro OPCIONAL de organizaciones y personas interesadas. Sin registrarse se puede consultar todo; con registro se pueden recibir
// alertas de oportunidades. En este prototipo el registro vive solo en el navegador y el envío de alertas es SIMULADO: no se manda ningún
// correo. En producción los datos irían a una base protegida (Ley 1581 de 2012) y el envío lo haría un servicio de correo.

import { PAISES } from '../data/catalogos';
import { correoValido } from './buzon';
import { TEMAS_RE, OFERTAS, type Oferta } from './oferta';

export const TIPOS_ORGANIZACION = ['Universidad o centro de investigación', 'Empresa', 'Organización social o fundación', 'Gobierno local o entidad pública', 'Organismo multilateral o red de ciudades', 'Persona (a título individual)'] as const;
export type TipoOrganizacion = (typeof TIPOS_ORGANIZACION)[number];
export const INTERESES = TEMAS_RE.map(([t]) => t);
export const PAISES_REGISTRO = [...PAISES.map((p) => ({ iso: p.iso, nombre: p.nombre })), { iso: '170', nombre: 'Colombia' }].filter((p, i, a) => a.findIndex((x) => x.iso === p.iso) === i).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

export interface Registro {
  id: string;
  creado: string; // ISO
  nombre: string;
  tipo: TipoOrganizacion;
  pais: string; // nombre
  intereses: string[];
  correo: string;
}
export interface EntradaRegistro { nombre: string; tipo: string; pais: string; intereses: string[]; correo: string; acepta: boolean }
export type ErroresRegistro = Partial<Record<keyof EntradaRegistro, string>>;

export function validarRegistro(e: EntradaRegistro): ErroresRegistro {
  const err: ErroresRegistro = {};
  if (e.nombre.trim().length < 3) err.nombre = 'Escribe el nombre de la organización o tu nombre (al menos 3 caracteres).';
  if (!(TIPOS_ORGANIZACION as readonly string[]).includes(e.tipo)) err.tipo = 'Selecciona el tipo de organización.';
  if (!PAISES_REGISTRO.some((p) => p.nombre === e.pais)) err.pais = 'Selecciona el país.';
  if (!e.intereses.length) err.intereses = 'Elige al menos un tema para saber qué alertas enviarte.';
  if (!e.correo.trim()) err.correo = 'Escribe un correo para recibir las alertas.';
  else if (!correoValido(e.correo)) err.correo = 'Escribe un correo válido, por ejemplo nombre@ejemplo.com.';
  if (!e.acepta) err.acepta = 'Debes aceptar el tratamiento de tus datos para registrarte.';
  return err;
}

export const CLAVE_REGISTROS = 'globo2.registros.v1';
export const CLAVE_ALERTAS = 'globo2.alertas-simuladas.v1';
const leer = <T>(clave: string, defecto: T): T => { try { const v = localStorage.getItem(clave); return v ? (JSON.parse(v) as T) : defecto; } catch { return defecto; } };
const escribir = (clave: string, valor: unknown) => { try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin almacenamiento */ } };

export const listarRegistros = (): Registro[] => leer<Registro[]>(CLAVE_REGISTROS, []);

export function registrar(e: EntradaRegistro, ahora: Date = new Date()): { ok: true; registro: Registro } | { ok: false; errores: ErroresRegistro } {
  const errores = validarRegistro(e);
  if (Object.keys(errores).length) return { ok: false, errores };
  const l = listarRegistros();
  const registro: Registro = { id: `REG-${String(l.length + 1).padStart(5, '0')}`, creado: ahora.toISOString().slice(0, 19), nombre: e.nombre.trim(), tipo: e.tipo as TipoOrganizacion, pais: e.pais, intereses: [...e.intereses], correo: e.correo.trim().toLowerCase() };
  escribir(CLAVE_REGISTROS, [...l, registro]);
  return { ok: true, registro };
}

// ---------- Alertas (simuladas) ----------

export interface Alerta { para: string; asunto: string; ofertas: Oferta[]; cuerpo: string[] }

/** Arma la alerta que recibiría la persona: ofertas abiertas de sus temas de interés, las que cierran primero. */
export function armarAlerta(r: Registro, ofertas: Oferta[] = OFERTAS, max = 5): Alerta {
  const coinciden = ofertas.filter((o) => o.estado !== 'Cerrada' && o.temas.some((t) => r.intereses.includes(t))).sort((a, b) => a.dias - b.dias || a.id.localeCompare(b.id)).slice(0, max);
  const asunto = coinciden.length ? `GLOBO: ${coinciden.length} ${coinciden.length === 1 ? 'oportunidad abierta' : 'oportunidades abiertas'} en tus temas` : 'GLOBO: por ahora no hay oportunidades abiertas en tus temas';
  const cuerpo = coinciden.length
    ? [`Hola, ${r.nombre}. Estas oportunidades del Boletín de Oferta Internacional de Bogotá siguen abiertas en tus temas (${r.intereses.join(', ')}):`, ...coinciden.map((o) => `• ${o.n} — cierra ${o.f}. ${o.u}`), 'Verifica siempre los requisitos en la fuente oficial. Para dejar de recibir estas alertas, responde «baja».']
    : [`Hola, ${r.nombre}. Hoy no hay oportunidades abiertas en tus temas (${r.intereses.join(', ')}). Te avisaremos cuando aparezca alguna.`];
  return { para: r.correo, asunto, ofertas: coinciden, cuerpo };
}

export interface AlertaSimulada { cuando: string; para: string; asunto: string }
export const listarAlertasSimuladas = (): AlertaSimulada[] => leer<AlertaSimulada[]>(CLAVE_ALERTAS, []);
/** «Envía» la alerta: solo la anota en una bandeja local. No usa red ni manda correos. */
export function simularEnvio(a: Alerta, ahora: Date = new Date()): AlertaSimulada {
  const s = { cuando: ahora.toISOString().slice(0, 19), para: a.para, asunto: a.asunto };
  escribir(CLAVE_ALERTAS, [...listarAlertasSimuladas(), s]);
  return s;
}
