import { describe, expect, it } from 'vitest';
import { cop, countBy, fecha, fechaHora, norm } from './format';

describe('formato es-CO', () => {
  it('cop con y sin modo compacto (millones)', () => {
    expect(cop(950)).toBe('$950');
    expect(cop(2_500_000, true)).toBe('$3 M');
    expect(cop(500_000, true)).toBe('$500.000');
  });
  it('fecha corta y fecha con hora', () => {
    expect(fecha('2026-11-30')).toBe('30 nov 2026');
    expect(fecha('')).toBe('—');
    expect(fechaHora('2026-03-05T09:30:00')).toBe('5 mar 2026 · 09:30');
  });
  it('norm quita tildes y mayúsculas', () => {
    expect(norm('Educación Ñandú')).toBe('educacion nandu');
  });
  it('countBy acepta claves simples y listas, y ordena de mayor a menor', () => {
    expect(countBy([{ t: ['a', 'b'] }, { t: ['a'] }], (x) => x.t)).toEqual([['a', 2], ['b', 1]]);
    expect(countBy(['x', 'y', 'y'], (s) => s)).toEqual([['y', 2], ['x', 1]]);
  });
});
