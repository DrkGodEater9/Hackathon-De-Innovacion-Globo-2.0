// Escritura de interacciones en el SERVIDOR: aquí se aplican las reglas de permisos (las mismas de src/lib/permisos.ts) con el
// rol y la entidad que trae el token firmado, nunca con lo que diga el navegador. Es lógica pura (sin hojas ni red).
//
// El navegador manda los datos que escribió la persona; el servidor decide lo demás: el id de una interacción nueva, el estado
// del flujo, el historial (quién y cuándo) y la entidad del funcionario.

import type { Interaccion, Usuario } from '../src/data/types.ts';
import { accionesDisponibles, puedeEditar, TRANSICION, type Accion } from '../src/lib/permisos.ts';
import type { Reclamaciones } from './sesion.ts';

export type Resultado = { ok: true; interaccion: Interaccion } | { ok: false; estado: number; error: string; mensaje: string };

const falla = (estado: number, error: string, mensaje: string): Resultado => ({ ok: false, estado, error, mensaje });

/** Límite de Google Sheets por celda (con margen): la interacción completa va en una sola celda. */
export const MAX_JSON = 45_000;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;
export const ACCIONES: readonly Accion[] = ['ENVIAR', 'DEVOLVER', 'VALIDAR', 'APROBAR'];

/** El usuario según el token (los permisos de src/lib/permisos.ts reciben un Usuario). */
export const usuarioDeToken = (c: Reclamaciones): Usuario => ({ id: c.sub, nombre: c.nom, correo: '', rol: c.rol, entidadId: c.ent, activo: true });

const evento = (u: Usuario, ahora: number, accion: string, comentario?: string) => ({
  fecha: new Date(ahora).toISOString().slice(0, 19),
  usuario: u.nombre,
  rol: u.rol,
  entidadId: u.entidadId,
  accion,
  ...(comentario ? { comentario: comentario.slice(0, 1000) } : {}),
});

function aplicar(i: Interaccion, a: Accion, u: Usuario, ahora: number, comentario?: string): Interaccion {
  const t = TRANSICION[a];
  return { ...i, flujo: t.destino, historial: [...i.historial, evento(u, ahora, t.texto, comentario)] };
}

export interface EntradaGuardar {
  /** Lo que escribió la persona en el formulario. Su id, flujo e historial se ignoran. */
  entrante: unknown;
  /** true = es una interacción nueva; false = edita `entrante.id`, que debe existir. */
  nueva: boolean;
  /** true = además de guardar, enviarla a revisión. */
  enviar: boolean;
  existente: Interaccion | null;
  /** Id que se asigna si es nueva (lo calcula el repositorio). */
  idNuevo: string;
  claims: Reclamaciones;
  ahora: number;
}

export function guardarInteraccion(e: EntradaGuardar): Resultado {
  const u = usuarioDeToken(e.claims);
  const x = e.entrante as Partial<Interaccion> | null;
  if (!x || typeof x !== 'object' || Array.isArray(x)) return falla(400, 'datos_invalidos', 'La interacción no tiene el formato esperado.');
  if (typeof x.nombre !== 'string' || x.nombre.trim().length < 5) return falla(400, 'datos_invalidos', 'El nombre de la interacción debe tener al menos 5 caracteres.');
  if (typeof x.entidadId !== 'string' || !Array.isArray(x.aliados) || !Array.isArray(x.entidadesSecundarias)) return falla(400, 'datos_invalidos', 'Faltan datos de la interacción.');

  let base: Interaccion;
  if (e.nueva) {
    if (typeof x.fechaRegistro !== 'string' || !FECHA.test(x.fechaRegistro)) return falla(400, 'datos_invalidos', 'La fecha de registro no es válida.');
    // Un funcionario solo registra a nombre de su propia entidad.
    if (u.rol !== 'ADMIN' && x.entidadId !== u.entidadId) return falla(403, 'otra_entidad', 'Solo puedes registrar interacciones de tu entidad.');
    base = { ...(x as Interaccion), id: e.idNuevo, flujo: 'BORRADOR', historial: [evento(u, e.ahora, 'Creó la interacción')] };
  } else {
    const ex = e.existente;
    if (!ex) return falla(404, 'no_existe', 'No existe esa interacción.');
    if (!puedeEditar(ex, u)) return falla(403, 'sin_permiso', 'No puedes modificar esta interacción: es de otra entidad o ya está en revisión.');
    base = {
      ...(x as Interaccion),
      id: ex.id,
      fechaRegistro: ex.fechaRegistro,
      flujo: ex.flujo,
      // Solo la Consejería (administrador) puede cambiar la entidad principal.
      entidadId: u.rol === 'ADMIN' ? x.entidadId : ex.entidadId,
      historial: [...ex.historial, evento(u, e.ahora, 'Actualizó la información')],
    };
  }

  let r = base;
  if (e.enviar) {
    if (!accionesDisponibles(r, u).includes('ENVIAR')) return falla(409, 'estado_invalido', 'Esta interacción no se puede enviar a revisión en su estado actual.');
    r = aplicar(r, 'ENVIAR', u, e.ahora);
  }
  if (JSON.stringify(r).length > MAX_JSON) return falla(413, 'muy_grande', 'La interacción es demasiado grande para guardarse. Resume los textos largos.');
  return { ok: true, interaccion: r };
}

export interface EntradaTransicion {
  existente: Interaccion | null;
  accion: unknown;
  comentario: unknown;
  claims: Reclamaciones;
  ahora: number;
}

export function transicionar(e: EntradaTransicion): Resultado {
  const u = usuarioDeToken(e.claims);
  const accion = ACCIONES.find((a) => a === e.accion);
  if (!accion) return falla(400, 'accion_invalida', 'La acción debe ser ENVIAR, DEVOLVER, VALIDAR o APROBAR.');
  if (!e.existente) return falla(404, 'no_existe', 'No existe esa interacción.');
  if (!accionesDisponibles(e.existente, u).includes(accion)) {
    return falla(403, 'sin_permiso', 'Tu perfil no puede dar este paso sobre la interacción en su estado actual.');
  }
  const comentario = typeof e.comentario === 'string' ? e.comentario.trim() : '';
  if (accion === 'DEVOLVER' && comentario.length < 5) return falla(400, 'comentario_requerido', 'Explica qué debe corregirse (mínimo 5 caracteres).');
  return { ok: true, interaccion: aplicar(e.existente, accion, u, e.ahora, comentario) };
}

/** Quita el nombre de la persona del historial (consulta pública: solo rol y entidad, Ley 1581 de 2012). */
export const sinNombres = (i: Interaccion): Interaccion => ({ ...i, historial: i.historial.map((h) => ({ ...h, usuario: '' })) });
