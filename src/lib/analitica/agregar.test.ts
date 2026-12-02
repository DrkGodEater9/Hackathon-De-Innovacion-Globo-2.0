import { describe, expect, it } from 'vitest';
import {
  busquedasFrecuentes, busquedasSinResultado, embudo, entre, escalaDe, filtrosMasUsados, mapaCalor, paginasMasVistas, resumen, serieVisitas, sesionesPorDispositivo, sesionesPorOrigen, usoAsistente,
} from './agregar';
import { DIAS_DEMO, FIN_DEMO, generarEventosDemo } from './demo';
import { calcularIndicadores, LINEA_BASE, type EntradaIndicadores } from './indicadores';
import type { DatosEvento, EventoUso, TipoEvento } from './tipos';

const D = (dia: number, hora = 10) => Date.UTC(2026, 10, dia, hora);
let n = 0;
const ev = (tipo: TipoEvento, sid: string, t: number, datos: DatosEvento = {}, extra: Partial<EventoUso> = {}): EventoUso => ({ t, sid, vid: extra.vid ?? sid, tipo, ruta: '/', dispositivo: 'escritorio', origen: 'directo', datos, ...extra, ...(n++ ? {} : {}) });

describe('resumen', () => {
  const eventos = [
    ev('vista', 'a', D(1)), ev('vista', 'a', D(1), {}, { ruta: '/interacciones' }), ev('busqueda', 'a', D(1), { texto: 'x', resultados: 1 }),
    ev('vista', 'b', D(2), {}, { vid: 'v1' }), ev('filtro', 'b', D(2), { faceta: 'anio' }, { vid: 'v1' }),
    ev('vista', 'c', D(5), {}, { vid: 'v1' }), ev('asistente', 'c', D(5), { pregunta: 'x', entendio: true }, { vid: 'v1' }), ev('descarga', 'c', D(5), { recurso: 'r', formato: 'csv' }, { vid: 'v1' }),
  ];
  const r = resumen(eventos);
  it('cuenta visitas, sesiones y consultas', () => {
    expect(r).toMatchObject({ visitas: 4, sesiones: 3, consultas: 3, busquedas: 1, preguntas: 1, descargas: 1 });
  });
  it('un recurrente es un visitante que volvió en otro día', () => {
    expect(r.visitantes).toBe(2);
    expect(r.recurrentes).toBe(1); // v1 vino el 2 y el 5; «a» solo el 1
  });
  it('filtra por fechas', () => {
    expect(entre(eventos, D(1, 0), D(2, 23))).toHaveLength(5);
    expect(resumen(entre(eventos, D(1, 0), D(2, 23))).recurrentes).toBe(0);
  });
});

describe('listados', () => {
  const e = [
    ev('vista', 'a', D(1)), ev('vista', 'b', D(1)), ev('vista', 'c', D(1), {}, { ruta: '/acerca' }),
    ev('busqueda', 'a', D(1), { texto: 'movilidad', resultados: 10 }), ev('busqueda', 'b', D(1), { texto: 'movilidad', resultados: 10 }), ev('busqueda', 'c', D(1), { texto: 'blockchain', resultados: 0 }),
    ev('filtro', 'a', D(1), { faceta: 'anio' }), ev('filtro', 'a', D(1), { faceta: 'anio' }), ev('filtro', 'a', D(1), { faceta: 'pais' }),
  ];
  it('páginas más vistas, búsquedas y filtros', () => {
    expect(paginasMasVistas(e)).toEqual([['/', 2], ['/acerca', 1]]);
    expect(busquedasFrecuentes(e)[0]).toEqual(['movilidad', 2]);
    expect(busquedasSinResultado(e)).toEqual([['blockchain', 1]]);
    expect(filtrosMasUsados(e)).toEqual([['anio', 2], ['pais', 1]]);
  });
});

describe('embudo', () => {
  it('portada → consulta → descarga o contacto, por sesión', () => {
    const e = [
      ev('vista', 'a', D(1)), ev('busqueda', 'a', D(1), { texto: 'x', resultados: 1 }), ev('descarga', 'a', D(1), { recurso: 'r', formato: 'csv' }),
      ev('vista', 'b', D(1)), ev('filtro', 'b', D(1), { faceta: 'anio' }),
      ev('vista', 'c', D(1)),
      ev('vista', 'd', D(1), {}, { ruta: '/interacciones' }), ev('descarga', 'd', D(1), { recurso: 'r', formato: 'csv' }), // no entró por la portada
      ev('vista', 'f', D(1)), ev('vista', 'f', D(1), {}, { ruta: '/oportunidades' }), ev('sugerencia', 'f', D(1), { tipo: 'sugerencia' }),
    ];
    expect(embudo(e)).toEqual({ portada: 4, consulta: 3, accion: 2 });
  });
});

describe('asistente, dispositivo y origen', () => {
  const e = [
    ev('asistente', 'a', D(1), { pregunta: 'p1', entendio: true, region: 'Asia y Pacífico', tema: 'Educación' }), ev('asistente', 'a', D(1), { pregunta: 'p2', entendio: false }),
    ev('asistente', 'b', D(1), { pregunta: 'p1', entendio: true, region: 'Asia y Pacífico' }), ev('asistente', 'b', D(1), { pregunta: 'p3', entendio: true, region: 'Europa' }),
    ev('vista', 'c', D(1), {}, { dispositivo: 'celular', origen: 'externo' }), ev('vista', 'c', D(1), {}, { dispositivo: 'celular', origen: 'externo' }),
  ];
  it('preguntas, porcentaje de «no entendí», regiones y temas', () => {
    const a = usoAsistente(e);
    expect(a).toMatchObject({ preguntas: 4, sinEntender: 1, porcentajeSinEntender: 25 });
    expect(a.regiones[0]).toEqual(['Asia y Pacífico', 2]);
    expect(a.temas).toEqual([['Educación', 1]]);
    expect(a.frecuentes[0]).toEqual(['p1', 2]);
  });
  it('sin preguntas el porcentaje es 0, no NaN', () => {
    expect(usoAsistente([]).porcentajeSinEntender).toBe(0);
  });
  it('cuenta sesiones (no eventos) por dispositivo y por origen', () => {
    expect(sesionesPorDispositivo(e)).toEqual([['celular', 1], ['escritorio', 2]]);
    expect(sesionesPorOrigen(e)).toEqual([['directo', 2], ['interno', 0], ['externo', 1]]);
  });
});

describe('mapa de calor y serie', () => {
  it('cuenta clics por celda de la cuadrícula 10 × 10 y ignora valores fuera de rango o de otras pantallas', () => {
    const e = [ev('clic', 'a', D(1), { id: 'x', cx: 2, cy: 3 }), ev('clic', 'a', D(1), { id: 'x', cx: 2, cy: 3 }), ev('clic', 'a', D(1), { id: 'y', cx: 99, cy: -4 }), ev('clic', 'a', D(1), { id: 'z', cx: 1, cy: 1 }, { ruta: '/acerca' })];
    const m = mapaCalor(e, '/');
    expect(m.total).toBe(3);
    expect(m.celdas[3][2]).toBe(2);
    expect(m.celdas[0][9]).toBe(1); // 99 y -4 se acotan a la esquina
    expect(m.max).toBe(2);
    expect(m.celdas).toHaveLength(10);
    expect(m.celdas.every((f) => f.length === 10)).toBe(true);
  });
  it('la serie usa días, semanas o meses según el largo del periodo', () => {
    expect(escalaDe(D(1), D(20))).toBe('dia');
    expect(escalaDe(D(1) - 90 * 864e5, D(1))).toBe('semana');
    expect(escalaDe(D(1) - 300 * 864e5, D(1))).toBe('mes');
    const e = [ev('vista', 'a', D(2)), ev('vista', 'a', D(3)), ev('vista', 'a', D(10))];
    expect(serieVisitas(e, D(1), D(30)).datos).toEqual([['2026-11-02', 1], ['2026-11-03', 1], ['2026-11-10', 1]]);
    expect(serieVisitas(e, D(1) - 90 * 864e5, D(30)).datos).toEqual([['2026-11-02', 2], ['2026-11-09', 1]]); // semanas desde el lunes
  });
});

describe('datos de demostración', () => {
  const demo = generarEventosDemo();
  it('son deterministas y están marcados como demostración', () => {
    expect(demo.length).toBeGreaterThan(10_000);
    expect(demo.every((e) => e.demo === true)).toBe(true);
    expect(generarEventosDemo()).toBe(demo); // misma lista en memoria
    expect(demo.slice(0, 5).map((e) => e.t)).toEqual([...demo].sort((a, b) => a.t - b.t).slice(0, 5).map((e) => e.t));
  });
  it('cubren los 180 días hasta la fecha de corte y todos los tipos de evento', () => {
    expect(demo[demo.length - 1].t).toBeLessThanOrEqual(FIN_DEMO + 864e5);
    expect(demo[0].t).toBeGreaterThanOrEqual(FIN_DEMO - (DIAS_DEMO + 1) * 864e5);
    expect(new Set(demo.map((e) => e.tipo)).size).toBe(10);
  });
  it('no traen datos personales: solo ids aleatorios y textos de ejemplo', () => {
    const texto = JSON.stringify(demo.slice(0, 5000).map(({ sid, vid, ruta, datos }) => ({ sid, vid, ruta, datos }))); // sin la marca de tiempo, que sí tiene 13 cifras
    expect(texto).not.toMatch(/@|\b\d{7,}\b/);
    expect(demo.every((e) => /^s|^v/.test(e.sid) || /^v/.test(e.vid))).toBe(true);
  });
  it('la vista no sale vacía: hay sesiones, búsquedas sin resultado, mapa de calor y asistente', () => {
    const r = resumen(demo);
    expect(r.sesiones).toBeGreaterThan(1000);
    expect(busquedasSinResultado(demo).length).toBeGreaterThan(0);
    expect(mapaCalor(demo, '/').total).toBeGreaterThan(100);
    expect(usoAsistente(demo).porcentajeSinEntender).toBeGreaterThan(0);
  });
});

describe('indicadores de éxito: nunca se inventa un número', () => {
  const base: EntradaIndicadores = { indicadoresPublicados: 20, consultas: 1200, diasMedidos: 90, hayMediciones: true, apertura: { abiertos: 6, noReservados: 6 }, registrados: 4, recurrentes: 30, reportes: 12, fuente: 'real' };
  it('devuelve los cinco, cada uno con línea base y meta', () => {
    const i = calcularIndicadores(base);
    expect(i.map((x) => x.id)).toEqual([1, 2, 3, 4, 5]);
    for (const x of i) { expect(x.lineaBase).toBeTruthy(); expect(x.meta).toBeTruthy(); expect(x.titulo).toBeTruthy(); }
    expect(i[0].lineaBase).toContain('3.631');
    expect(i[0].lineaBase).toContain('1.083');
    expect(i[2].valor).toContain('100 %');
    expect(i[1].lineaBase).toMatch(/cero/i);
    expect(LINEA_BASE).toMatchObject({ relacionamientos: 3631, aliados: 1083, instrumentos: 133, entidades: 61, usoExterno: 0 });
  });
  it('el 4 (uso para decisiones) siempre es «Sin medición» y dice qué falta; el dato indirecto no lo reemplaza', () => {
    const i4 = calcularIndicadores(base)[3];
    expect(i4.estado).toBe('sin medición');
    expect(i4.valor).toBe('Sin medición');
    expect(i4.faltante).toMatch(/decisiones|encuesta/);
    expect(i4.nota).toMatch(/12 reportes/);
  });
  it('sin mediciones, el 2 y el 5 quedan «Sin medición» con lo que falta', () => {
    const i = calcularIndicadores({ ...base, hayMediciones: false, registrados: 0, consultas: 0, recurrentes: 0 });
    expect(i[1].estado).toBe('sin medición');
    expect(i[1].faltante).toBeTruthy();
    expect(i[4].estado).toBe('sin medición');
  });
  it('sin catálogo de datos abiertos, el 3 es «Sin medición»', () => {
    const i3 = calcularIndicadores({ ...base, apertura: null })[2];
    expect(i3.estado).toBe('sin medición');
    expect(i3.faltante).toMatch(/catálogo/);
  });
  it('con datos de demostración lo dice en el valor y no proyecta a un año', () => {
    const i2 = calcularIndicadores({ ...base, fuente: 'demo', diasMedidos: 90 })[1];
    expect(i2.valor).toContain('demostración');
    expect(i2.nota).toMatch(/no se proyecta/);
  });
});
