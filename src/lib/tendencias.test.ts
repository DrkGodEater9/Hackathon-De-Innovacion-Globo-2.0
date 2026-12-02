import { describe, expect, it } from 'vitest';
import { ALIADOS, ENTIDADES, paisPorIso, PROGRAMAS_PDD } from '../data/catalogos';
import { HOY } from '../data/radar';
import { generarInteracciones } from '../data/seed';
import type { Interaccion } from '../data/types';
import { num } from './format';
import { enriquecerOferta } from './oferta';
import {
  aCsv, aliadosRecurrentes, anioDe, anioTexto, antiguedadTexto, calcular, cambios, coincidencias, etiquetaDe, hallazgos, matrizCsv, pctTexto, PESOS, quienBaja, quienSube, resumenTexto, signo, variacion,
} from './tendencias';

const base = generarInteracciones()[0];
const objetivos = Object.keys(PROGRAMAS_PDD);
const conPais = (iso: string) => ALIADOS.find((a) => a.pais === iso)!;
const [esp, jpn, bra] = ['724', '392', '076'].map((iso) => conPais(iso));
const regionDe = (a: { pais: string | null }) => paisPorIso.get(a.pais!)!.region;
const [e1, e2, e3] = ENTIDADES;

let n = 0;
function mk(o: Partial<Interaccion> & { aliado?: { id: string }[] } = {}): Interaccion {
  const { aliado, ...resto } = o;
  return {
    ...base, id: `T-${++n}`, flujo: 'APROBADA', fechaRegistro: '2026-03-10', entidadId: e1.id, objetivoPDD: objetivos[0], programa: PROGRAMAS_PDD[objetivos[0]][0],
    tipoColaboracion: 'Alianza', tipoInstrumento: 'Sin tipo de instrumento', formalizacion: 'No es necesaria', entidadesSecundarias: [],
    aliados: (aliado ?? [esp]).map((a) => ({ aliadoId: a.id, aporteNoMonetario: '', moneda: 'USD', valor: 0 })), ...resto,
  };
}
const varias = (cuantas: number, o: Partial<Interaccion> & { aliado?: { id: string }[] }) => Array.from({ length: cuantas }, () => mk(o));

describe('variación y etiqueta', () => {
  it('porcentaje redondeado y sin base', () => {
    expect(variacion(4, 5)).toBe(25);
    expect(variacion(3, 2)).toBe(-33);
    expect(variacion(0, 4)).toBeNull();
    expect(pctTexto(4, 5)).toBe('+25%');
    expect(pctTexto(3, 2)).toBe('−33%');
    expect(pctTexto(0, 2)).toBeNull();
    expect(signo(0)).toBe('0');
  });
  it('Estable si el cambio es menor al 10 %; si no, Sube o Baja', () => {
    expect(etiquetaDe(20, 20)).toBe('Estable');
    expect(etiquetaDe(20, 21)).toBe('Estable');
    expect(etiquetaDe(20, 22)).toBe('Sube');
    expect(etiquetaDe(20, 18)).toBe('Baja');
    expect(etiquetaDe(0, 1)).toBe('Sube');
  });
});

describe('interacciones en proceso', () => {
  it('no entran en los cálculos y se cuentan aparte, por estado', () => {
    const items = [mk(), mk(), mk({ flujo: 'BORRADOR' }), mk({ flujo: 'REVISION_CDRI' }), mk({ flujo: 'REVISION_CDRI' }), mk({ flujo: 'REVISION_ADMIN' })];
    const r = calcular(items, HOY, []);
    expect(r.aprobadas).toHaveLength(2);
    expect(r.enProceso.total).toBe(4);
    expect(r.enProceso.porEstado).toEqual({ BORRADOR: 1, REVISION_CDRI: 2, REVISION_ADMIN: 1 });
    expect(r.porAnio.reduce((s, x) => s + x.total, 0)).toBe(2);
  });
});

describe('tendencias por año', () => {
  const items = [...varias(4, { fechaRegistro: '2025-05-01' }), ...varias(6, { fechaRegistro: '2026-05-01' }), ...varias(1, { fechaRegistro: '2023-05-01' })];
  it('cuenta por año y calcula la variación contra el año anterior', () => {
    const r = calcular(items, HOY, []);
    expect(r.porAnio.map((x) => [x.anio, x.total])).toEqual([[2023, 1], [2025, 4], [2026, 6]]);
    expect(r.porAnio[0].variacion).toBeNull();
    expect(r.porAnio[2]).toMatchObject({ variacion: '+50%', etiqueta: 'Sube' });
  });
  it('compara los dos últimos años solo si son consecutivos', () => {
    const r = calcular(items, HOY, []);
    expect(r.y2).toBe(2026);
    expect(r.y1).toBe(2025);
    const salto = calcular([...varias(3, { fechaRegistro: '2023-05-01' }), ...varias(3, { fechaRegistro: '2026-05-01' })], HOY, []);
    expect(salto.y1).toBeNull();
  });
  it('objetivos que suben y que bajan', () => {
    const its = [...varias(2, { fechaRegistro: '2025-01-01', objetivoPDD: objetivos[0] }), ...varias(5, { fechaRegistro: '2026-01-01', objetivoPDD: objetivos[0] }),
      ...varias(4, { fechaRegistro: '2025-01-01', objetivoPDD: objetivos[1] }), ...varias(1, { fechaRegistro: '2026-01-01', objetivoPDD: objetivos[1] })];
    const c = cambios(its, (i) => i.objetivoPDD, 2025, 2026);
    expect(quienSube(c)[0]).toMatchObject({ clave: objetivos[0], antes: 2, despues: 5, delta: 3, pct: '+150%', etiqueta: 'Sube' });
    expect(quienBaja(c)[0]).toMatchObject({ clave: objetivos[1], antes: 4, despues: 1, delta: -3, pct: '−75%', etiqueta: 'Baja' });
  });
  it('países de los aliados que suben y bajan', () => {
    const its = [...varias(1, { fechaRegistro: '2025-01-01', aliado: [esp] }), ...varias(3, { fechaRegistro: '2026-01-01', aliado: [esp] }), ...varias(2, { fechaRegistro: '2025-01-01', aliado: [jpn] })];
    const r = calcular(its, HOY, []);
    expect(quienSube(r.paises)[0]).toMatchObject({ clave: paisPorIso.get('724')!.nombre, delta: 2 });
    expect(quienBaja(r.paises)[0]).toMatchObject({ clave: paisPorIso.get('392')!.nombre, delta: -2 });
  });
});

describe('patrones de relacionamiento', () => {
  const its = [...varias(3, { aliado: [esp], objetivoPDD: objetivos[0] }), ...varias(1, { aliado: [jpn], objetivoPDD: objetivos[0] }), mk({ aliado: [esp, bra], objetivoPDD: objetivos[1] })];
  const r = calcular(its, HOY, []);
  it('la matriz objetivo × región cuenta cada interacción en cada región distinta que toca', () => {
    const f0 = r.matriz.find((m) => m.tema === objetivos[0])!;
    expect(f0.celdas[regionDe(esp)]).toBe(3);
    expect(f0.celdas[regionDe(jpn)]).toBe(1);
    expect(f0.total).toBe(4);
    const f1 = r.matriz.find((m) => m.tema === objetivos[1])!;
    expect(f1.celdas[regionDe(esp)]).toBe(1);
    expect(f1.celdas[regionDe(bra)]).toBe(1);
    expect(f1.total).toBe(1); // la interacción cuenta una sola vez en el total
  });
  it('los pares objetivo–país vienen ordenados por frecuencia', () => {
    expect(r.pares[0]).toMatchObject({ tema: objetivos[0], pais: paisPorIso.get('724')!.nombre, n: 3 });
  });
  it('el tipo más usado por objetivo', () => {
    const t = calcular([mk({ tipoColaboracion: 'Alianza' }), mk({ tipoColaboracion: 'Alianza' }), mk({ tipoColaboracion: 'Proyecto' })], HOY, []);
    expect(t.tiposPorTema[0]).toMatchObject({ primero: 'Alianza (2)', segundo: 'Proyecto (1)' });
  });
});

describe('actores estratégicos', () => {
  const its = [mk({ aliado: [esp], entidadId: e1.id, fechaRegistro: '2024-02-01' }), mk({ aliado: [esp], entidadId: e2.id, fechaRegistro: '2025-02-01' }), mk({ aliado: [esp], entidadId: e2.id, fechaRegistro: '2026-02-01' }), mk({ aliado: [jpn], entidadId: e3.id })];
  it('aliados recurrentes con entidades distintas y años activos', () => {
    const a = aliadosRecurrentes(its);
    expect(a[0]).toMatchObject({ id: esp.id, n: 3, anios: [2024, 2025, 2026] });
    expect(a[0].entidades).toHaveLength(2);
    expect(a[1].n).toBe(1);
  });
  it('los puentes son los aliados con dos o más entidades', () => {
    const r = calcular(its, HOY, []);
    expect(r.puentes.map((p) => p.id)).toEqual([esp.id]);
    expect(r.entidades[0][1]).toBe(2);
  });
});

describe('brechas', () => {
  it('países con aliados pero sin instrumento firmado', () => {
    const its = [
      mk({ aliado: [esp], tipoInstrumento: 'Convenio', formalizacion: 'Con formalización' }),
      mk({ aliado: [jpn], tipoInstrumento: 'Convenio', formalizacion: 'En trámite' }),
      mk({ aliado: [bra] }),
    ];
    const r = calcular(its, HOY, []);
    const m = new Map(r.paisesSinInstrumento.map((x) => [x.pais, x.situacion]));
    expect(m.has(paisPorIso.get('724')!.nombre)).toBe(false);
    expect(m.get(paisPorIso.get('392')!.nombre)).toBe('Hay instrumento sin firmar');
    expect(m.get(paisPorIso.get('076')!.nombre)).toBe('No hay instrumento registrado');
  });
  it('instrumentos sin firmar: los más antiguos primero y con su antigüedad', () => {
    const its = [mk({ fechaRegistro: '2026-06-30', tipoInstrumento: 'Convenio', formalizacion: 'Sin formalización' }), mk({ fechaRegistro: '2024-11-30', tipoInstrumento: 'Convenio', formalizacion: 'En trámite' }), mk({ tipoInstrumento: 'Convenio', formalizacion: 'No es necesaria' })];
    const r = calcular(its, '2026-11-30', []);
    expect(r.totalInstrumentosSinFirmar).toBe(2);
    expect(r.instrumentosSinFirmar[0]).toMatchObject({ anio: 2024, antiguedad: '2 años' });
    expect(r.instrumentosSinFirmar[1].antiguedad).toBe('5 meses');
  });
  it('programas del Plan sin interacciones aprobadas en el año más reciente', () => {
    const p0 = PROGRAMAS_PDD[objetivos[0]];
    const r = calcular([mk({ programa: p0[0], fechaRegistro: '2026-02-01' }), mk({ programa: p0[1], fechaRegistro: '2025-02-01' })], HOY, []);
    const sin = r.programasSinActividad.map((b) => b.programa);
    expect(sin).not.toContain(p0[0]);
    expect(sin).toContain(p0[1]);
    expect(r.anioBrechas).toBe(2026);
  });
  it('la antigüedad se escribe en meses y años', () => {
    expect(antiguedadTexto(10)).toBe('Menos de 1 mes');
    expect(antiguedadTexto(45)).toBe('1 mes');
    expect(antiguedadTexto(400)).toBe('1 año y 1 mes');
    expect(antiguedadTexto(365 * 3)).toBe('3 años');
  });
});

describe('oportunidades cruzadas', () => {
  const oferta = (extra: Partial<ReturnType<typeof enriquecerOferta>>) => ({ ...enriquecerOferta({ n: 'Convocatoria X', d: 'Texto', t: 'Convocatorias', f: '2026-12-31', u: 'https://x.org/' }, HOY), aliadoIds: [], paises: [], temas: [], oferentes: ['Aliado X'], ...extra });
  const its = [...varias(2, { aliado: [esp] }), mk({ aliado: [jpn] })];
  it('puntúa por aliado oferente y por país, y escribe la razón', () => {
    const c = coincidencias(its, [oferta({ aliadoIds: [esp.id], paises: ['724'] })]);
    expect(c).toHaveLength(1);
    expect(c[0].puntaje).toBe(PESOS.aliado + 2 + PESOS.pais); // aliado oferente (40 + 2 interacciones) + un país con interacciones (12)
    expect(c[0].razon).toMatch(/oferente \(Aliado X\) ya tiene 2 interacciones aprobadas/);
  });
  it('ignora ofertas cerradas y las que no coinciden con nada', () => {
    expect(coincidencias(its, [oferta({ aliadoIds: [esp.id], estado: 'Cerrada' }), oferta({})])).toHaveLength(0);
  });
  it('devuelve como máximo las 3 mejores, ordenadas por puntaje', () => {
    const c = coincidencias(its, [oferta({ aliadoIds: [jpn.id], id: 'a', oferentes: ['A'] }), oferta({ aliadoIds: [esp.id], id: 'b', oferentes: ['B'] }), oferta({ paises: ['724'], id: 'c', oferentes: ['C'] }), oferta({ paises: ['392'], id: 'd', oferentes: ['D'] })]);
    expect(c.map((x) => x.oferta.id)).toEqual(['b', 'a', 'c']);
  });
});

describe('hallazgos', () => {
  it('con pocos datos dice que no hay datos suficientes y no concluye', () => {
    const r = calcular([mk({ fechaRegistro: '2025-01-01' }), mk({ fechaRegistro: '2026-01-01' })], HOY, []);
    expect(r.hallazgos.length).toBeGreaterThanOrEqual(4);
    expect(r.hallazgos.filter((h) => h.startsWith('No hay datos suficientes')).length).toBeGreaterThanOrEqual(4);
  });
  it('con datos suficientes trae cifras y no afirma causas ni pronósticos', () => {
    const its = [...varias(4, { fechaRegistro: '2025-04-01', objetivoPDD: objetivos[1], aliado: [jpn] }), ...varias(8, { fechaRegistro: '2026-04-01', objetivoPDD: objetivos[0], aliado: [esp] }), ...varias(1, { fechaRegistro: '2026-04-01', objetivoPDD: objetivos[1], aliado: [jpn] })];
    const r = calcular(its, HOY, []);
    expect(r.hallazgos[0]).toBe('Las interacciones aprobadas pasaron de 4 en 2025 a 9 en 2026 (+125%).');
    expect(r.hallazgos.join(' ')).toMatch(/pasó de 0 a 8|pasó de 4 a 1/);
    expect(r.hallazgos.join(' ')).toMatch(/8 de 8 interacciones del objetivo/);
    expect(r.hallazgos.join(' ')).not.toMatch(/porque|debido a|se debe|pronóstic|predic|va a |irá/i);
    expect(r.hallazgos.length).toBeLessThanOrEqual(6);
  });
  it('un solo año no se puede comparar', () => {
    const h = hallazgos({ ...calcular([mk(), mk(), mk()], HOY, []) });
    expect(h[0]).toMatch(/para comparar años/);
  });
});

describe('exportar', () => {
  it('CSV separado por «;» con comillas cuando hace falta', () => {
    expect(aCsv([{ A: 'x', B: 'a;b', C: 'di "hola"', D: 3 }])).toBe('A;B;C;D\nx;"a;b";"di ""hola""";3');
    expect(aCsv([])).toBe('');
  });
});

describe('con los datos sintéticos completos', () => {
  const r = calcular(generarInteracciones(), HOY);
  it('produce entre 4 y 6 hallazgos y las 3 oportunidades', () => {
    expect(r.aprobadas.length).toBeGreaterThan(1000);
    expect(r.hallazgos.length).toBeGreaterThanOrEqual(4);
    expect(r.hallazgos.length).toBeLessThanOrEqual(6);
    expect(r.oportunidades).toHaveLength(3);
  });
  it('las aprobadas y las en proceso suman el total', () => {
    expect(r.aprobadas.length + r.enProceso.total).toBe(generarInteracciones().length);
  });
  it('todos los años analizados son de interacciones aprobadas', () => {
    expect(r.porAnio.reduce((s, x) => s + x.total, 0)).toBe(r.aprobadas.length);
  });
});

describe('oportunidades: el puntaje pesa lo que distingue a cada oferta', () => {
  const oferta = (extra: Partial<ReturnType<typeof enriquecerOferta>>) => ({ ...enriquecerOferta({ n: 'Convocatoria X', d: 'Texto', t: 'Convocatorias', f: '2026-12-31', u: 'https://x.org/' }, HOY), aliadoIds: [], paises: [], temas: [], oferentes: ['Aliado X'], ...extra });
  // Muchas interacciones del tema «Educación»; pocas con el aliado oferente.
  const muchas = [...varias(1500, { nombre: 'Programa de educación bilingüe', aliado: [bra] }), ...varias(2, { aliado: [esp] })];

  it('el aporte del tema está limitado y nunca supera al de tener al aliado oferente', () => {
    const [soloTema] = coincidencias(muchas, [oferta({ temas: ['Educación'] })]);
    const [conAliado] = coincidencias(muchas, [oferta({ aliadoIds: [esp.id] })]);
    expect(soloTema.puntaje).toBeLessThanOrEqual(PESOS.temaMax);
    expect(conAliado.puntaje).toBeGreaterThan(soloTema.puntaje);
  });
  it('con 1.500 interacciones del tema, una oferta con aliado ordena primero que una solo de tema', () => {
    const c = coincidencias(muchas, [oferta({ id: 't', temas: ['Educación'], oferentes: ['T'] }), oferta({ id: 'a', aliadoIds: [esp.id], oferentes: ['A'] })]);
    expect(c.map((x) => x.oferta.id)).toEqual(['a', 't']);
  });
  it('prefiere el tema específico antes que «Gobierno y democracia», que es muy general', () => {
    const [c] = coincidencias(muchas, [oferta({ temas: ['Gobierno y democracia', 'Educación'] })]);
    expect(c.razon).toMatch(/«Educación»/);
    expect(c.razon).not.toMatch(/Gobierno y democracia/);
  });
  it('si hay dos temas específicos, usa el que aparece en el título de la oferta', () => {
    const [c] = coincidencias(muchas, [oferta({ n: 'Curso de educación para ciudades', temas: ['Clima y ambiente', 'Educación'] })]);
    expect(c.razon).toMatch(/«Educación»/);
  });
  it('una sola oferta por oferente: no se repite la misma razón', () => {
    const c = coincidencias(muchas, [oferta({ id: '1', aliadoIds: [esp.id], oferentes: ['Mismo'] }), oferta({ id: '2', aliadoIds: [esp.id], oferentes: ['Mismo'] }), oferta({ id: '3', aliadoIds: [bra.id], oferentes: ['Otro'] })]);
    expect(c.slice(0, 2).map((x) => x.oferta.oferentes[0]).sort()).toEqual(['Mismo', 'Otro']);
    expect(new Set(c.slice(0, 2).map((x) => x.razon)).size).toBe(2);
  });
  it('los números de la razón llevan separador de miles', () => {
    const [c] = coincidencias(muchas, [oferta({ aliadoIds: [bra.id] })]);
    expect(c.razon).toContain('1.500');
    expect(c.razon).not.toContain('1500');
  });
});

describe('brechas: no cambian con el filtro de año (código y texto coinciden)', () => {
  // Varios años, con instrumentos firmados y sin firmar en distintos años y países.
  const todos = [
    ...varias(3, { fechaRegistro: '2024-03-01', aliado: [esp], tipoInstrumento: 'Convenio', formalizacion: 'Con formalización' }),
    ...varias(2, { fechaRegistro: '2024-06-01', aliado: [jpn], tipoInstrumento: 'Convenio', formalizacion: 'En trámite' }),
    ...varias(3, { fechaRegistro: '2025-03-01', aliado: [bra], tipoInstrumento: 'Convenio', formalizacion: 'Sin formalización' }),
    ...varias(4, { fechaRegistro: '2025-09-01', aliado: [esp] }),
    ...varias(5, { fechaRegistro: '2026-02-01', aliado: [jpn, bra] }),
  ];
  const sin = calcular(todos, HOY, [], todos);
  const con2025 = calcular(todos.filter((i) => anioDe(i) === 2025), HOY, [], todos);

  it('el filtro de año sí cambia el análisis, pero no las brechas', () => {
    expect(con2025.aprobadas.length).toBe(7);
    expect(sin.aprobadas.length).toBe(17);
    expect(con2025.paisesSinInstrumento).toEqual(sin.paisesSinInstrumento);
    expect(con2025.instrumentosSinFirmar).toEqual(sin.instrumentosSinFirmar);
    expect(con2025.totalInstrumentosSinFirmar).toBe(sin.totalInstrumentosSinFirmar);
    expect(con2025.programasSinActividad).toEqual(sin.programasSinActividad);
    expect(con2025.anioBrechas).toBe(2026);
    expect(con2025.paisesConAliados).toBe(sin.paisesConAliados);
  });
  it('las cifras de brechas son las de todos los años (no las de 2025)', () => {
    expect(sin.totalInstrumentosSinFirmar).toBe(5);
    expect(sin.paisesSinInstrumento.map((x) => x.pais)).toContain(paisPorIso.get('076')!.nombre);
    expect(sin.paisesConAliados).toBe(3);
  });
  it('la frase de brechas de los Hallazgos es idéntica con y sin filtro de año', () => {
    expect(con2025.hallazgos.at(-1)).toBe(sin.hallazgos.at(-1));
    expect(sin.hallazgos.at(-1)).toMatch(/de 3 países con interacciones aprobadas no tienen un instrumento firmado; 5 instrumentos figuran sin firma/);
  });
  it('sin pasar el conjunto de brechas, usa los mismos datos del análisis (comportamiento por defecto)', () => {
    const solo2025 = calcular(todos.filter((i) => anioDe(i) === 2025), HOY, []);
    expect(solo2025.totalInstrumentosSinFirmar).toBe(3);
  });
  it('los demás filtros sí se aplican a las brechas (el que arma el conjunto los respeta)', () => {
    const soloEsp = todos.filter((i) => i.aliados.some((a) => a.aliadoId === esp.id));
    const r = calcular(soloEsp, HOY, [], soloEsp);
    expect(r.paisesConAliados).toBe(1);
    expect(r.totalInstrumentosSinFirmar).toBe(0);
  });
});

describe('los años no llevan separador de miles', () => {
  it('anioTexto muestra 2026, no 2.026', () => {
    expect(anioTexto(2026)).toBe('2026');
    expect(anioTexto(null)).toBe('—');
    // por eso la tarjeta recibe texto: un número pasaría por num() y saldría «2.026»
    expect(num(2026)).toBe('2.026');
  });
  it('ningún año sale con separador en las tablas ni en los textos generados', () => {
    const its = [...varias(5, { fechaRegistro: '2025-04-01' }), ...varias(8, { fechaRegistro: '2026-04-01', tipoInstrumento: 'Convenio', formalizacion: 'En trámite' })];
    const r = calcular(its, HOY, []);
    const textos = [...r.hallazgos, resumenTexto(r, '', '1 dic 2026'), ...r.porAnio.map((x) => String(x.anio)), ...r.instrumentosSinFirmar.map((x) => String(x.anio))].join(' | ');
    expect(textos).not.toMatch(/\b[12]\.0\d\d\b/);
    expect(textos).toContain('2026');
  });
});

describe('separador de miles en todo el texto generado', () => {
  const its = [...varias(1041, { fechaRegistro: '2025-04-01', objetivoPDD: objetivos[0] }), ...varias(806, { fechaRegistro: '2026-04-01', objetivoPDD: objetivos[0] })];
  const r = calcular(its, HOY, []);
  it('los hallazgos usan 1.041 (no 1041)', () => {
    expect(r.hallazgos[0]).toBe('Las interacciones aprobadas pasaron de 1.041 en 2025 a 806 en 2026 (−23%).');
    const todo = r.hallazgos.join(' ');
    expect(todo).not.toMatch(/\b\d{4,}\b(?<!2025)(?<!2026)/);
    expect(todo).toContain('1.041');
  });
  it('Copiar resumen también', () => {
    const t = resumenTexto(r, '', '1 dic 2026');
    expect(t).toContain('1.847');
    expect(t).not.toContain('1847');
    expect(t).toContain('1.041');
  });
  it('el CSV de la matriz usa el mismo formato que la pantalla', () => {
    const [fila] = matrizCsv(r);
    expect(fila.Total).toBe('1.847');
    expect(Object.values(fila)).toContain('1.847');
    expect(aCsv(matrizCsv(r)).split('\n')[1]).toContain('1.847');
  });
});
