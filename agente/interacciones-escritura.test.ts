import { describe, expect, it } from 'vitest';
import { generarInteracciones } from '../src/data/seed';
import type { Interaccion } from '../src/data/types';
import { guardarInteraccion, sinNombres, transicionar, MAX_JSON } from './interacciones-escritura';
import type { Reclamaciones } from './sesion';

const AHORA = Date.UTC(2026, 11, 1, 15, 0, 0);
const admin: Reclamaciones = { sub: 'U-003', rol: 'ADMIN', ent: 'EN-01', nom: 'Administrador GLOBO', exp: AHORA + 1e6 };
const func: Reclamaciones = { sub: 'U-001', rol: 'ENLACE_ENTIDAD', ent: 'EN-03', nom: 'Funcionario IDT', exp: AHORA + 1e6 };
const base = generarInteracciones()[0];
const formulario = (extra: Partial<Interaccion> = {}): Interaccion => ({ ...base, id: '', nombre: 'Memorando con la ciudad de Lyon', entidadId: 'EN-03', fechaRegistro: '2026-12-01', ...extra });
const guardada = (flujo: Interaccion['flujo'], entidadId = 'EN-03'): Interaccion => ({ ...base, id: '2026-0900', flujo, entidadId, historial: [] });

describe('crear una interacción', () => {
  it('el servidor pone el id, el estado BORRADOR y el historial; ignora lo que mande el navegador', () => {
    const r = guardarInteraccion({ entrante: formulario({ flujo: 'APROBADA', id: '9999-0001', historial: [{ fecha: 'x', usuario: 'Otra persona', accion: 'Aprobó' }] }), nueva: true, enviar: false, existente: null, idNuevo: '2026-4062', claims: func, ahora: AHORA });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.interaccion.id).toBe('2026-4062');
    expect(r.interaccion.flujo).toBe('BORRADOR');
    expect(r.interaccion.historial).toHaveLength(1);
    expect(r.interaccion.historial[0]).toMatchObject({ usuario: 'Funcionario IDT', rol: 'ENLACE_ENTIDAD', entidadId: 'EN-03', accion: 'Creó la interacción', fecha: '2026-12-01T15:00:00' });
  });
  it('un funcionario no puede registrar a nombre de otra entidad; el administrador sí', () => {
    const otra = formulario({ entidadId: 'EN-09' });
    const f = guardarInteraccion({ entrante: otra, nueva: true, enviar: false, existente: null, idNuevo: '2026-4062', claims: func, ahora: AHORA });
    expect(f.ok).toBe(false);
    expect(!f.ok && f.estado).toBe(403);
    expect(guardarInteraccion({ entrante: otra, nueva: true, enviar: false, existente: null, idNuevo: '2026-4062', claims: admin, ahora: AHORA }).ok).toBe(true);
  });
  it('crear y enviar a revisión en un solo paso deja dos eventos y el estado en revisión', () => {
    const r = guardarInteraccion({ entrante: formulario(), nueva: true, enviar: true, existente: null, idNuevo: '2026-4062', claims: func, ahora: AHORA });
    expect(r.ok && r.interaccion.flujo).toBe('REVISION_CDRI');
    expect(r.ok && r.interaccion.historial.map((h) => h.accion)).toEqual(['Creó la interacción', 'Envió a revisión de la Consejería']);
  });
  it('rechaza datos mal formados, nombre corto, fecha inválida y tamaño excesivo', () => {
    const n = (entrante: unknown) => guardarInteraccion({ entrante, nueva: true, enviar: false, existente: null, idNuevo: 'x', claims: admin, ahora: AHORA });
    expect(n(null).ok).toBe(false);
    expect(n([]).ok).toBe(false);
    expect(n(formulario({ nombre: 'abc' })).ok).toBe(false);
    expect(n(formulario({ fechaRegistro: 'ayer' })).ok).toBe(false);
    const grande = n(formulario({ descripcion: 'x'.repeat(MAX_JSON) }));
    expect(!grande.ok && grande.estado).toBe(413);
  });
});

describe('editar una interacción existente', () => {
  const editar = (existente: Interaccion | null, claims: Reclamaciones, entrante: Interaccion = formulario({ id: '2026-0900' })) =>
    guardarInteraccion({ entrante, nueva: false, enviar: false, existente, idNuevo: '', claims, ahora: AHORA });

  it('el funcionario edita lo suyo en borrador o devuelta y se conserva el estado', () => {
    const r = editar(guardada('DEVUELTA'), func);
    expect(r.ok && r.interaccion.flujo).toBe('DEVUELTA');
    expect(r.ok && r.interaccion.historial.at(-1)?.accion).toBe('Actualizó la información');
  });
  it('el funcionario no edita lo de otra entidad ni lo que ya está en revisión o aprobado', () => {
    for (const ex of [guardada('BORRADOR', 'EN-09'), guardada('REVISION_CDRI'), guardada('REVISION_ADMIN'), guardada('APROBADA')]) {
      const r = editar(ex, func);
      expect(!r.ok && r.estado).toBe(403);
    }
  });
  it('el funcionario no puede cambiar la entidad ni el estado desde el formulario', () => {
    const r = editar(guardada('BORRADOR'), func, formulario({ id: '2026-0900', entidadId: 'EN-09', flujo: 'APROBADA' }));
    expect(r.ok && r.interaccion.entidadId).toBe('EN-03');
    expect(r.ok && r.interaccion.flujo).toBe('BORRADOR');
  });
  it('el administrador edita cualquiera menos lo aprobado; y puede cambiar la entidad', () => {
    expect(editar(guardada('REVISION_CDRI', 'EN-09'), admin).ok).toBe(true);
    expect(editar(guardada('APROBADA'), admin).ok).toBe(false);
    const r = editar(guardada('BORRADOR'), admin, formulario({ id: '2026-0900', entidadId: 'EN-09' }));
    expect(r.ok && r.interaccion.entidadId).toBe('EN-09');
  });
  it('una interacción que no existe → 404', () => {
    const r = editar(null, admin);
    expect(!r.ok && r.estado).toBe(404);
  });
  it('enviar a revisión solo si el estado lo permite', () => {
    const r = guardarInteraccion({ entrante: formulario({ id: '2026-0900' }), nueva: false, enviar: true, existente: guardada('REVISION_CDRI'), idNuevo: '', claims: admin, ahora: AHORA });
    expect(r.ok).toBe(false);
  });
});

describe('pasos del flujo', () => {
  const paso = (existente: Interaccion | null, accion: unknown, claims: Reclamaciones, comentario?: unknown) => transicionar({ existente, accion, comentario, claims, ahora: AHORA });

  it('el funcionario envía lo suyo, pero no devuelve, valida ni aprueba', () => {
    expect(paso(guardada('BORRADOR'), 'ENVIAR', func).ok).toBe(true);
    for (const [flujo, accion] of [['REVISION_CDRI', 'VALIDAR'], ['REVISION_CDRI', 'DEVOLVER'], ['REVISION_ADMIN', 'APROBAR']] as const) {
      const r = paso(guardada(flujo), accion, func, 'por favor corrijan esto');
      expect(!r.ok && r.estado).toBe(403);
    }
  });
  it('no puede enviar lo de otra entidad', () => {
    expect(paso(guardada('BORRADOR', 'EN-09'), 'ENVIAR', func).ok).toBe(false);
  });
  it('el administrador recorre el flujo completo y queda quién hizo cada paso', () => {
    let i = guardada('BORRADOR');
    for (const a of ['ENVIAR', 'VALIDAR', 'APROBAR'] as const) {
      const r = paso(i, a, admin);
      expect(r.ok).toBe(true);
      if (r.ok) i = r.interaccion;
    }
    expect(i.flujo).toBe('APROBADA');
    expect(i.historial.map((h) => h.rol)).toEqual(['ADMIN', 'ADMIN', 'ADMIN']);
    expect(paso(i, 'APROBAR', admin).ok).toBe(false); // ya aprobada: no hay más pasos
  });
  it('devolver exige un comentario de al menos 5 caracteres, que queda en el historial', () => {
    const ex = guardada('REVISION_CDRI');
    expect(paso(ex, 'DEVOLVER', admin, '  ').ok).toBe(false);
    const r = paso(ex, 'DEVOLVER', admin, 'Falta el monto del aliado');
    expect(r.ok && r.interaccion.flujo).toBe('DEVUELTA');
    expect(r.ok && r.interaccion.historial.at(-1)?.comentario).toBe('Falta el monto del aliado');
  });
  it('rechaza acciones inventadas y ids inexistentes', () => {
    expect(paso(guardada('BORRADOR'), 'BORRAR', admin).ok).toBe(false);
    expect(paso(null, 'ENVIAR', admin).ok).toBe(false);
  });
});

describe('consulta pública', () => {
  it('sinNombres quita el nombre de la persona pero deja rol y entidad', () => {
    const i = { ...guardada('REVISION_CDRI'), historial: [{ fecha: 'f', usuario: 'Ana Pérez', rol: 'ENLACE_ENTIDAD' as const, entidadId: 'EN-03', accion: 'Creó la interacción' }] };
    const p = sinNombres(i);
    expect(p.historial[0].usuario).toBe('');
    expect(p.historial[0]).toMatchObject({ rol: 'ENLACE_ENTIDAD', entidadId: 'EN-03' });
    expect(JSON.stringify(p)).not.toContain('Ana');
  });
});
