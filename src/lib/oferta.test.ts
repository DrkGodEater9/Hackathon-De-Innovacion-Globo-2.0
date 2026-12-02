import { describe, expect, it } from 'vitest';
import { cierreOferta, diasEntre, enriquecerOferta, estadoOferta, idOferta, normalizarEnlace, OFERTAS } from './oferta';

describe('estado y cierre de una oferta', () => {
  it('días entre fechas', () => {
    expect(diasEntre('2026-11-30', '2026-12-10')).toBe(10);
    expect(diasEntre('2026-11-30', '2026-11-20')).toBe(-10);
  });
  it('estado: cerrada, por cerrar (≤15 días) o abierta', () => {
    expect(estadoOferta(-1)).toBe('Cerrada');
    expect(estadoOferta(0)).toBe('Por cerrar');
    expect(estadoOferta(15)).toBe('Por cerrar');
    expect(estadoOferta(16)).toBe('Abierta');
  });
  it('cierre por rangos', () => {
    expect(cierreOferta(-3)).toBe('Ya cerró');
    expect(cierreOferta(7)).toBe('En los próximos 7 días');
    expect(cierreOferta(30)).toBe('En los próximos 30 días');
    expect(cierreOferta(90)).toBe('En 1 a 3 meses');
    expect(cierreOferta(91)).toBe('En más de 3 meses');
  });
});

describe('enlaces e identificadores', () => {
  it('corrige http://https:// y fuerza https', () => {
    expect(normalizarEnlace('http://https://ejemplo.org/x')).toBe('https://ejemplo.org/x');
    expect(normalizarEnlace(' http://ejemplo.org ')).toBe('https://ejemplo.org');
  });
  it('el id es estable y distinto para ofertas distintas', () => {
    const a = { n: 'Beca A', u: 'https://a.org' };
    expect(idOferta(a)).toBe(idOferta({ ...a }));
    expect(idOferta(a)).not.toBe(idOferta({ n: 'Beca B', u: 'https://a.org' }));
    expect(idOferta(a)).toMatch(/^OF-[0-9a-f]{8}$/);
  });
});

describe('enriquecerOferta', () => {
  const raw = { n: 'Beca de maestría en Japón', d: 'Programa virtual para colombianos. Recursos económicos: no.', t: 'Educación y becas', f: '2026-12-20', u: 'http://https://becas.jp/x' };
  const o = enriquecerOferta(raw, '2026-11-30');
  it('calcula días, estado y modalidad con la fecha de referencia dada', () => {
    expect(o.dias).toBe(20);
    expect(o.estado).toBe('Abierta');
    expect(o.modalidad).toBe('Virtual');
    expect(o.u).toBe('https://becas.jp/x');
  });
  it('detecta nivel educativo y elegibilidad', () => {
    expect(o.nivel).toContain('Maestría');
    expect(o.elegibilidad).toBe('Colombia incluida explícitamente');
  });
  it('lee la financiación del texto', () => {
    expect(o.financiacion).toBe('Sin financiación o gratuita');
  });
});

describe('boletín cargado', () => {
  it('no tiene ids repetidos y todos los enlaces son https', () => {
    expect(new Set(OFERTAS.map((x) => x.id)).size).toBe(OFERTAS.length);
    expect(OFERTAS.every((x) => x.u.startsWith('https://'))).toBe(true);
  });
});
