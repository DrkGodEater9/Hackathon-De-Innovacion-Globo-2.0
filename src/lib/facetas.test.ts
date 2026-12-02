import { describe, expect, it } from 'vitest';
import { facetar, type DefFaceta } from './facetas';

interface Fruta { nombre: string; color: string; origen: string[] }
const frutas: Fruta[] = [
  { nombre: 'fresa', color: 'rojo', origen: ['co'] },
  { nombre: 'manzana', color: 'rojo', origen: ['co', 'cl'] },
  { nombre: 'banano', color: 'amarillo', origen: ['co'] },
  { nombre: 'uva', color: 'morado', origen: ['cl'] },
];
const defs: DefFaceta<Fruta>[] = [
  { id: 'color', label: 'Color', get: (f) => f.color },
  { id: 'origen', label: 'Origen', get: (f) => f.origen },
];

describe('facetar', () => {
  it('sin filtros devuelve todo y cuenta cada opción', () => {
    const { resultado, facetas } = facetar(frutas, defs, {});
    expect(resultado).toHaveLength(4);
    expect(facetas[0].opciones.find((o) => o.valor === 'rojo')?.n).toBe(2);
  });
  it('filtra con AND entre facetas y OR dentro de una faceta', () => {
    expect(facetar(frutas, defs, { color: ['rojo', 'amarillo'] }).resultado).toHaveLength(3);
    expect(facetar(frutas, defs, { color: ['rojo'], origen: ['cl'] }).resultado.map((f) => f.nombre)).toEqual(['manzana']);
  });
  it('los conteos de una faceta ignoran su propio filtro (para poder cambiar de opción)', () => {
    const { facetas } = facetar(frutas, defs, { color: ['rojo'] });
    const colores = facetas.find((f) => f.id === 'color')!.opciones;
    expect(colores.find((o) => o.valor === 'amarillo')?.n).toBe(1);
    const origen = facetas.find((f) => f.id === 'origen')!.opciones;
    expect(origen.find((o) => o.valor === 'cl')?.n).toBe(1); // solo la manzana roja
  });
  it('una opción seleccionada sin resultados sigue visible', () => {
    const { facetas } = facetar(frutas, defs, { color: ['morado'], origen: ['co'] });
    const morado = facetas.find((f) => f.id === 'color')!.opciones.find((o) => o.valor === 'morado');
    expect(morado?.sel).toBe(true);
  });
  it('el filtro extra (búsqueda de texto) se aplica antes', () => {
    const { resultado } = facetar(frutas, defs, {}, (f) => f.nombre.startsWith('b'));
    expect(resultado.map((f) => f.nombre)).toEqual(['banano']);
  });
  it('una faceta dependiente solo aparece si su padre tiene selección', () => {
    const dep: DefFaceta<Fruta>[] = [...defs, { id: 'tipo', label: 'Tipo', get: (f) => f.nombre, dependeDe: 'color' }];
    expect(facetar(frutas, dep, {}).facetas.map((f) => f.id)).not.toContain('tipo');
    expect(facetar(frutas, dep, { color: ['rojo'] }).facetas.map((f) => f.id)).toContain('tipo');
  });
});
