// Autenticación DE DEMOSTRACIÓN con dos cuentas: un administrador y un funcionario.
// Las claves no están en texto plano, pero esto NO es seguridad real: el código corre en el navegador y cualquiera puede
// leerlo. Sirve para mostrar los dos perfiles en la demo. En producción, el ingreso lo valida el backend (SSO del Distrito).

import { USUARIOS_DEMO } from '../data/seed';
import type { Usuario } from '../data/types';

export interface Cuenta {
  usuarioId: string;
  tipoDocumento: string;
  documento: string;
  /** SHA-256 hexadecimal de `globo2|<documento>|<clave>`. */
  hashClave: string;
  /** Texto de ayuda en la pantalla de ingreso (las claves de demostración son públicas a propósito). */
  claveDemo: string;
}

export const CUENTAS: Cuenta[] = [
  { usuarioId: 'U-003', tipoDocumento: 'Cédula de ciudadanía', documento: '1000000001', claveDemo: 'Globo-Admin-2026', hashClave: '195fb92ec5c3cc247ccc2d90f7dc61ad3023a83f0590ccc93305f8644c0c75f0' },
  { usuarioId: 'U-001', tipoDocumento: 'Cédula de ciudadanía', documento: '1000000002', claveDemo: 'Globo-Func-2026', hashClave: 'fb8870cb88c8105b127baccbdc171a6d39ef33703742fb27500a9d65d9323c54' },
];

export async function hashClave(documento: string, clave: string): Promise<string> {
  const datos = new TextEncoder().encode(`globo2|${documento}|${clave}`);
  const resumen = await crypto.subtle.digest('SHA-256', datos);
  return Array.from(new Uint8Array(resumen), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Devuelve el usuario si el tipo de documento, el número y la clave coinciden con una cuenta activa; si no, null. */
export async function verificarCredenciales(tipoDocumento: string, documento: string, clave: string): Promise<Usuario | null> {
  const doc = documento.trim();
  const cuenta = CUENTAS.find((c) => c.tipoDocumento === tipoDocumento && c.documento === doc);
  if (!cuenta) return null;
  if ((await hashClave(doc, clave)) !== cuenta.hashClave) return null;
  return USUARIOS_DEMO.find((u) => u.id === cuenta.usuarioId && u.activo) ?? null;
}

export const usuarioPorId = (id: string | null): Usuario | null => (id ? USUARIOS_DEMO.find((u) => u.id === id && u.activo && CUENTAS.some((c) => c.usuarioId === id)) ?? null : null);
