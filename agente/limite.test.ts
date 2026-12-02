import { describe, expect, it } from 'vitest';
import { contadoresEnMemoria, crearLimitadorVentana } from './limite';

describe('limitador por ventana fija', () => {
  it('permite hasta el máximo y luego bloquea dentro de la misma ventana', () => {
    let ahora = 0;
    const permitir = crearLimitadorVentana(contadoresEnMemoria(), () => ahora);
    expect([1, 2, 3].map(() => permitir('a', 3, 600))).toEqual([true, true, true]);
    expect(permitir('a', 3, 600)).toBe(false);
    ahora += 1000; // misma ventana de 10 min
    expect(permitir('a', 3, 600)).toBe(false);
  });
  it('cada clave tiene su propio contador', () => {
    const permitir = crearLimitadorVentana(contadoresEnMemoria(), () => 0);
    permitir('a', 1, 600);
    expect(permitir('a', 1, 600)).toBe(false);
    expect(permitir('b', 1, 600)).toBe(true);
  });
  it('al cambiar de ventana el contador se reinicia', () => {
    let ahora = 0;
    const permitir = crearLimitadorVentana(contadoresEnMemoria(), () => ahora);
    permitir('a', 1, 600);
    expect(permitir('a', 1, 600)).toBe(false);
    ahora = 601 * 1000;
    expect(permitir('a', 1, 600)).toBe(true);
  });
});
