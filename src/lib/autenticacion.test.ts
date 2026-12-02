import { describe, expect, it } from 'vitest';
import { CUENTAS, hashClave, usuarioPorId, verificarCredenciales } from './autenticacion';

const CC = 'Cédula de ciudadanía';
const admin = CUENTAS.find((c) => c.usuarioId === 'U-003')!;
const func = CUENTAS.find((c) => c.usuarioId === 'U-001')!;

describe('verificarCredenciales', () => {
  it('hay exactamente dos cuentas: administrador y funcionario', () => {
    expect(CUENTAS).toHaveLength(2);
  });
  it('el hash guardado corresponde a la clave de demostración', async () => {
    for (const c of CUENTAS) expect(await hashClave(c.documento, c.claveDemo)).toBe(c.hashClave);
  });
  it('entra el administrador con sus datos', async () => {
    const u = await verificarCredenciales(CC, admin.documento, admin.claveDemo);
    expect(u?.rol).toBe('ADMIN');
  });
  it('entra el funcionario con sus datos y es enlace de entidad', async () => {
    const u = await verificarCredenciales(CC, ` ${func.documento} `, func.claveDemo);
    expect(u?.rol).toBe('ENLACE_ENTIDAD');
  });
  it('rechaza clave equivocada, documento desconocido y tipo de documento distinto', async () => {
    expect(await verificarCredenciales(CC, admin.documento, 'otra-clave')).toBeNull();
    expect(await verificarCredenciales(CC, '999', admin.claveDemo)).toBeNull();
    expect(await verificarCredenciales('Pasaporte', admin.documento, admin.claveDemo)).toBeNull();
  });
  it('la clave de un usuario no sirve con el documento del otro', async () => {
    expect(await verificarCredenciales(CC, admin.documento, func.claveDemo)).toBeNull();
  });
});

describe('usuarioPorId (restaurar la sesión guardada)', () => {
  it('acepta solo ids que tienen cuenta', () => {
    expect(usuarioPorId('U-003')?.rol).toBe('ADMIN');
    expect(usuarioPorId('U-001')?.rol).toBe('ENLACE_ENTIDAD');
    expect(usuarioPorId('U-002')).toBeNull(); // existe como usuario pero no tiene credenciales
    expect(usuarioPorId('inventado')).toBeNull();
    expect(usuarioPorId(null)).toBeNull();
  });
});
