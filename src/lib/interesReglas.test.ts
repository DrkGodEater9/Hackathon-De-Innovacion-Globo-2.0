import { describe, expect, it } from 'vitest';
import { huellaDiaria, MAX_COMENTARIO, revisarComentario } from './interesReglas';

describe('huellaDiaria', () => {
  it('misma persona y día → misma huella; otro día u otra persona → distinta', () => {
    const h = huellaDiaria('1.2.3.4', '2026-12-01', 'sal');
    expect(huellaDiaria('1.2.3.4', '2026-12-01', 'sal')).toBe(h);
    expect(huellaDiaria('1.2.3.4', '2026-12-02', 'sal')).not.toBe(h);
    expect(huellaDiaria('5.6.7.8', '2026-12-01', 'sal')).not.toBe(h);
  });
  it('no contiene la IP en claro', () => {
    expect(huellaDiaria('1.2.3.4', '2026-12-01', 'sal')).not.toContain('1.2.3.4');
  });
});

describe('revisarComentario', () => {
  it('acepta vacío y comentarios normales', () => {
    expect(revisarComentario('')).toBeNull();
    expect(revisarComentario(undefined)).toBeNull();
    expect(revisarComentario('Me parece útil para las bibliotecas del Distrito.')).toBeNull();
  });
  it('rechaza correos, teléfonos y documentos', () => {
    expect(revisarComentario('escríbanme a ana@correo.com')).toMatch(/datos personales/);
    expect(revisarComentario('llámeme al 300 123 4567')).toMatch(/datos personales/);
    expect(revisarComentario('mi cédula 1020304050')).toMatch(/datos personales/);
  });
  it('rechaza insultos y textos demasiado largos', () => {
    expect(revisarComentario('esto es una gonorrea')).toMatch(/insultos/);
    expect(revisarComentario('a'.repeat(MAX_COMENTARIO + 1))).toMatch(/280/);
  });
});
