// Filtro ciudadano «Me interesa para Bogotá» (plan §5): reglas compartidas por la página y la Edge Function `interes`.
// No se guardan nombres, correos ni IP en claro: solo una huella que cambia cada día con una sal secreta.

export const PERFILES_INTERES = {
  ciudadania: 'Ciudadanía',
  academia: 'Academia',
  empresa: 'Empresa',
  organizacion_social: 'Organización social',
  entidad_publica: 'Otra entidad pública',
} as const;
export type PerfilInteres = keyof typeof PERFILES_INTERES;
export const MAX_COMENTARIO = 280;

/** Hash FNV-1a (no criptográfico; en el servidor se usa SHA-256 con la sal). Sirve para la demo local y las pruebas. */
function fnv(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, '0');
}
/** Huella diaria: misma persona + mismo día → misma huella; al día siguiente cambia. No permite recuperar la IP. */
export const huellaDiaria = (ip: string, dia: string, sal: string) => fnv(`${sal}|${dia}|${ip}`) + fnv(`${ip}|${sal}|${dia}`);

const RE_CORREO = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const RE_TELEFONO = /(\+?\d[\d\s().-]{7,}\d)/;
const RE_DOCUMENTO = /\b(c\.?c\.?|cedula|cédula|documento)\s*(no\.?|número|numero)?\s*\d{6,}/i;
const GROSERIAS = /\b(hp|hijueputa|malparid[oa]s?|gonorrea|idiotas?|imbecil(es)?|imbécil(es)?|estupid[oa]s?|estúpid[oa]s?)\b/i;

/** Revisa el comentario opcional: largo, datos personales e insultos. Devuelve el motivo del rechazo o null. */
export function revisarComentario(texto: string | undefined | null): string | null {
  const t = (texto ?? '').trim();
  if (!t) return null;
  if (t.length > MAX_COMENTARIO) return `El comentario puede tener hasta ${MAX_COMENTARIO} caracteres.`;
  if (RE_CORREO.test(t) || RE_TELEFONO.test(t) || RE_DOCUMENTO.test(t)) return 'Quita correos, teléfonos o números de documento: no guardamos datos personales.';
  if (GROSERIAS.test(t)) return 'Reformula el comentario sin insultos.';
  return null;
}
