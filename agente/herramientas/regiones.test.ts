import { describe, expect, it } from 'vitest';
import { aliadoPorId, paisPorIso } from '../../src/data/catalogos';
import { crearRepositorioLocal } from '../repositorio/local';
import { buscarInteracciones, cifrasInteracciones, seleccionDesde } from './interacciones';
import type { CtxHerramienta } from './tipos';

const ctx = { repo: crearRepositorioLocal(), sesion: false } as unknown as CtxHerramienta;
const regionDeNombre = (n: string) => { const a = [...aliadoPorId.values()].find((x) => x.nombre === n)!; return a.pais ? paisPorIso.get(a.pais)!.region : 'Multilateral'; };

describe('herramientas del agente: región del aliado', () => {
  it('entiende «Asia» y lo aplica como filtro de región', () => {
    const { sel, etiquetas, noReconocidos } = seleccionDesde({ sector: ['Educación'], anio: ['2025'], region: ['Asia'] });
    expect(sel.region).toEqual(['Asia y Pacífico']);
    expect(etiquetas).toContain('Región Asia y Pacífico');
    expect(noReconocidos).toEqual([]);
  });
  it('una región desconocida se informa, no se ignora', () => {
    const { sel, noReconocidos } = seleccionDesde({ region: ['Narnia'] });
    expect(sel.region).toBeUndefined();
    expect(noReconocidos).toContain('región "Narnia"');
  });
  it('cifras: con «Asia», 2025 y Educación, aliados y países son solo de Asia y Pacífico', async () => {
    const r = await cifrasInteracciones.ejecutar({ sector: ['Educación'], anio: ['2025'], region: ['Asia'] }, ctx);
    const d = r.datos as { total: number; filtros_aplicados: string[]; aliados_principales: { nombre: string }[]; paises_principales: { nombre: string }[] };
    expect(d.total).toBeGreaterThan(0);
    expect(d.filtros_aplicados).toEqual(expect.arrayContaining(['Región Asia y Pacífico', 'Año 2025', 'Sector Educación']));
    expect(d.aliados_principales.length).toBeGreaterThan(0);
    for (const a of d.aliados_principales) expect(regionDeNombre(a.nombre)).toBe('Asia y Pacífico');
    for (const p of d.paises_principales) expect(paisPorIso.get([...paisPorIso.values()].find((x) => x.nombre === p.nombre)!.iso)!.region).toBe('Asia y Pacífico');
  });
  it('búsqueda: todas las interacciones devueltas tienen al menos un aliado de la región', async () => {
    const r = await buscarInteracciones.ejecutar({ region: ['Europa'], anio: ['2024'], limite: 8 }, ctx);
    const d = r.datos as { total: number; resultados: { aliados: string[] }[] };
    expect(d.total).toBeGreaterThan(0);
    for (const x of d.resultados) expect(x.aliados.some((a) => regionDeNombre(a) === 'Europa')).toBe(true);
  });
});
