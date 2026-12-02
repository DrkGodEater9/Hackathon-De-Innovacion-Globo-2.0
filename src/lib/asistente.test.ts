import { describe, expect, it } from 'vitest';
import { aliadoPorId, paisPorIso } from '../data/catalogos';
import { generarInteracciones } from '../data/seed';
import { responder, type Respuesta } from './asistente';
import { facetar } from './facetas';
import { FACETAS_LISTADO } from './filtrosInteracciones';
import { norm } from './format';
import { REGIONES, regionesEnTexto, resolverRegiones } from './regiones';

const its = generarInteracciones();
const preguntar = (q: string): Respuesta => responder(q, { interacciones: its, conSesion: false });
const dato = (r: Respuesta, k: string) => r.datos?.find(([x]) => x === k)?.[1] ?? '';
/** «Nombre A (3), Nombre B (2)» → ['Nombre A', 'Nombre B'] */
const nombres = (s: string) => s.split(/\)\s*,\s*/).map((x) => x.replace(/\s*\(\d[\d.]*\)?$/, '').trim()).filter(Boolean);
const regionDeAliado = (nombre: string) => {
  const a = [...aliadoPorId.values()].find((x) => x.nombre === nombre)!;
  return a.pais ? paisPorIso.get(a.pais)!.region : 'Multilateral';
};

describe('regiones y sinónimos', () => {
  const casos: [string, string][] = [
    ['Asia', 'Asia y Pacífico'], ['asiático', 'Asia y Pacífico'], ['asiáticos', 'Asia y Pacífico'], ['Oceanía', 'Asia y Pacífico'],
    ['Latinoamérica', 'América Latina y el Caribe'], ['latinoamericanos', 'América Latina y el Caribe'], ['LATAM', 'América Latina y el Caribe'], ['América Latina', 'América Latina y el Caribe'], ['el Caribe', 'América Latina y el Caribe'],
    ['Europa', 'Europa'], ['europeos', 'Europa'], ['europea', 'Europa'],
    ['Norteamérica', 'América del Norte'], ['América del Norte', 'América del Norte'],
    ['Medio Oriente', 'Medio Oriente y África'], ['África', 'Medio Oriente y África'], ['africanos', 'Medio Oriente y África'],
  ];
  it.each(casos)('«%s» → %s', (texto, region) => {
    expect(regionesEnTexto(norm(texto)).map((r) => r.region)).toEqual([region]);
    expect(resolverRegiones([texto])).toEqual([region]);
  });
  it('los nombres exactos de las regiones y «multilateral» se reconocen', () => {
    for (const r of REGIONES) expect(resolverRegiones([r])).toEqual([r]);
    expect(resolverRegiones(['organismos multilaterales'])).toEqual(['Multilateral']);
  });
  it('«Unión Europea» es un organismo, no la región; «Iberoamérica» tampoco', () => {
    expect(regionesEnTexto(norm('con la Unión Europea'))).toEqual([]);
    expect(regionesEnTexto(norm('Ciudades Iberoamericanas'))).toEqual([]);
  });
  it('lo desconocido no se convierte en una región', () => {
    expect(resolverRegiones(['Narnia', '', null])).toEqual([]);
  });
});

describe('asistente: «Alianzas de educación con Asia en 2025»', () => {
  const r = preguntar('Alianzas de educación con Asia en 2025');
  it('entiende sector, año y región, y los muestra en «Filtros que entendí»', () => {
    expect(r.filtros).toEqual(['Sector Educación', 'Año 2025', 'Región: Asia y Pacífico']);
    expect(r.noAplicado).toBeUndefined();
  });
  it('el enlace aplica la región del aliado', () => {
    const l = r.enlaces!.find((x) => x.to.startsWith('/interacciones'))!;
    const params = new URLSearchParams(l.to.split('?')[1]);
    expect(params.getAll('region')).toEqual(['Asia y Pacífico']);
    expect(params.getAll('anio')).toEqual(['2025']);
    expect(params.getAll('sector')).toEqual(['Educación']);
  });
  it('la cantidad coincide con filtrar por esos tres criterios', () => {
    const { resultado } = facetar(its, FACETAS_LISTADO, { sector: ['Educación'], anio: ['2025'], region: ['Asia y Pacífico'] });
    expect(dato(r, 'Interacciones').replace('.', '')).toBe(String(resultado.length));
    expect(resultado.length).toBeGreaterThan(0);
  });
  it('los aliados y países del resumen son solo de Asia y Pacífico (no España ni multilaterales)', () => {
    const aliados = nombres(dato(r, 'Aliados principales'));
    expect(aliados.length).toBeGreaterThan(0);
    for (const a of aliados) expect(regionDeAliado(a)).toBe('Asia y Pacífico');
    const paises = nombres(dato(r, 'Países de la región'));
    expect(paises.length).toBeGreaterThan(0);
    for (const p of paises) expect(paisPorIso.get([...paisPorIso.values()].find((x) => x.nombre === p)!.iso)!.region).toBe('Asia y Pacífico');
    expect(dato(r, 'Países de la región')).not.toMatch(/España|Multilateral/);
  });
});

describe('asistente: otras combinaciones', () => {
  it('solo región', () => {
    const r = preguntar('¿Qué hace Bogotá con Latinoamérica?');
    expect(r.filtros).toEqual(['Región: América Latina y el Caribe']);
    for (const p of nombres(dato(r, 'Países de la región'))) expect(paisPorIso.get([...paisPorIso.values()].find((x) => x.nombre === p)!.iso)!.region).toBe('América Latina y el Caribe');
  });
  it('región y año', () => {
    expect(preguntar('interacciones con Europa en 2024').filtros).toEqual(['Año 2024', 'Región: Europa']);
  });
  it('país (sin región)', () => {
    const r = preguntar('movilidad con Japón');
    expect(r.filtros).toEqual(['Japón', 'Sector Movilidad']);
  });
  it('país y región juntos', () => {
    const r = preguntar('educación con Japón y Europa en 2025');
    expect(r.filtros).toEqual(expect.arrayContaining(['Japón', 'Región: Europa', 'Año 2025', 'Sector Educación']));
  });
  it('sinónimo de país, EE. UU., sigue siendo país', () => {
    const r = preguntar('EE. UU. en 2026');
    expect(r.filtros).toEqual(['Estados Unidos', 'Año 2026']);
  });
  it('solo año', () => {
    expect(preguntar('cuántas interacciones hay en 2026').filtros).toEqual(['Año 2026']);
  });
  it('«Unión Europea» es un aliado, no la región Europa', () => {
    const r = preguntar('cooperación con la Unión Europea');
    expect(r.filtros).toEqual(['Unión Europea']);
  });
  it('si la palabra de región es parte del nombre de un aliado, no se agrega como región', () => {
    const r = preguntar('interacciones con CAF Banco de Desarrollo de América Latina');
    expect(r.filtros?.some((f) => f.startsWith('Región'))).toBe(false);
  });
});

describe('asistente: lo que no se pudo traducir se avisa', () => {
  it('un país o lugar desconocido', () => {
    const r = preguntar('alianzas de educación con Narnia en 2025');
    expect(r.noAplicado).toEqual(['Narnia']);
    expect(r.filtros).toEqual(['Sector Educación', 'Año 2025']);
  });
  it('un nombre de varias palabras se avisa junto', () => {
    expect(preguntar('interacciones con Nueva Zelanda').noAplicado).toEqual(['Nueva Zelanda']);
  });
  it('un año fuera del rango del sistema', () => {
    expect(preguntar('interacciones en 2019').noAplicado).toEqual(['2019']);
  });
  it('una palabra suelta que no es un filtro', () => {
    expect(preguntar('interacciones sobre blockchain en 2025').noAplicado).toEqual(['blockchain']);
  });
  it.each([
    '¿Cuántas interacciones hay en 2026?', '¿Qué hace Bogotá con Japón?', 'interacciones aprobadas de movilidad con universidades', 'alianzas de educación con Asia en 2025',
    'cooperación con la Unión Europea', 'interacciones vigentes de salud con Europa', 'EE. UU. en 2026', 'eventos deportivos con Brasil',
  ])('no avisa de más en «%s»', (q) => {
    expect(preguntar(q).noAplicado).toBeUndefined();
  });
  it('si no hay resultados, igual dice qué no pudo aplicar', () => {
    const r = preguntar('alianzas de educación con Asia en 2025 sobre blockchain');
    expect(r.noAplicado).toEqual(['blockchain']);
  });
});
