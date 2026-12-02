import { describe, expect, it } from 'vitest';
import type { EstadoFlujo } from '../data/catalogos';
import { generarInteracciones, USUARIOS_DEMO } from '../data/seed';
import type { Interaccion, Usuario } from '../data/types';
import { accionesDisponibles, esAdmin, puedeAdministrar, puedeEditar, puedeUsarVigia } from './permisos';

const admin = USUARIOS_DEMO.find((u) => u.id === 'U-003')!;
const funcionario = USUARIOS_DEMO.find((u) => u.id === 'U-001')!;
const interacciones = generarInteracciones();

/** Interacción de la entidad del funcionario (o de otra) en el estado pedido; si la semilla no tiene, se fabrica. */
function en(flujo: EstadoFlujo, deSuEntidad: boolean): Interaccion {
  const base = interacciones[0];
  const entidadId = deSuEntidad ? funcionario.entidadId : interacciones.find((i) => i.entidadId !== funcionario.entidadId)!.entidadId;
  return { ...base, flujo, entidadId };
}

describe('esAdmin y secciones internas', () => {
  it('solo el administrador administra y usa el Vigía', () => {
    expect(esAdmin(admin)).toBe(true);
    expect(esAdmin(funcionario)).toBe(false);
    expect(esAdmin(null)).toBe(false);
    expect(puedeAdministrar(funcionario)).toBe(false);
    expect(puedeUsarVigia(funcionario)).toBe(false);
    expect(puedeAdministrar(admin) && puedeUsarVigia(admin)).toBe(true);
  });
});

describe('puedeEditar', () => {
  it('sin sesión nadie edita', () => {
    expect(puedeEditar(en('BORRADOR', true), null)).toBe(false);
  });
  it('el funcionario edita lo de su entidad solo en borrador o devuelta', () => {
    expect(puedeEditar(en('BORRADOR', true), funcionario)).toBe(true);
    expect(puedeEditar(en('DEVUELTA', true), funcionario)).toBe(true);
    expect(puedeEditar(en('REVISION_CDRI', true), funcionario)).toBe(false);
    expect(puedeEditar(en('REVISION_ADMIN', true), funcionario)).toBe(false);
    expect(puedeEditar(en('APROBADA', true), funcionario)).toBe(false);
  });
  it('el funcionario no edita interacciones de otra entidad', () => {
    expect(puedeEditar(en('BORRADOR', false), funcionario)).toBe(false);
  });
  it('el administrador edita todo menos lo ya aprobado', () => {
    expect(puedeEditar(en('REVISION_CDRI', false), admin)).toBe(true);
    expect(puedeEditar(en('APROBADA', true), admin)).toBe(false);
  });
});

describe('accionesDisponibles', () => {
  const casos: [EstadoFlujo, boolean, Usuario | null, string[]][] = [
    ['BORRADOR', true, funcionario, ['ENVIAR']],
    ['DEVUELTA', true, funcionario, ['ENVIAR']],
    ['BORRADOR', false, funcionario, []],
    ['REVISION_CDRI', true, funcionario, []],
    ['REVISION_ADMIN', true, funcionario, []],
    ['APROBADA', true, funcionario, []],
    ['BORRADOR', false, admin, ['ENVIAR']],
    ['REVISION_CDRI', false, admin, ['DEVOLVER', 'VALIDAR']],
    ['REVISION_ADMIN', false, admin, ['DEVOLVER', 'APROBAR']],
    ['APROBADA', false, admin, []],
    ['BORRADOR', true, null, []],
    ['REVISION_CDRI', true, null, []],
  ];
  it.each(casos)('%s (propia=%s) → %j', (flujo, propia, u, esperado) => {
    expect(accionesDisponibles(en(flujo, propia), u)).toEqual(esperado);
  });

  it('el funcionario nunca puede validar ni aprobar', () => {
    const estados: EstadoFlujo[] = ['BORRADOR', 'DEVUELTA', 'REVISION_CDRI', 'REVISION_ADMIN', 'APROBADA'];
    for (const e of estados) {
      const a = accionesDisponibles(en(e, true), funcionario);
      expect(a).not.toContain('VALIDAR');
      expect(a).not.toContain('APROBAR');
      expect(a).not.toContain('DEVOLVER');
    }
  });
});
