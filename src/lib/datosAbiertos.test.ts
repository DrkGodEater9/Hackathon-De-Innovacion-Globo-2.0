import { describe, expect, it } from 'vitest';
import { generarInteracciones } from '../data/seed';
import { aCsvAbierto, aJson, CONJUNTOS, conjuntoPorId, crearFiltro, ErrorFiltro, FECHA_CORTE, filasDe, LICENCIA, NO_PUBLICADOS, resumenApertura } from './datosAbiertos';
import { facetar } from './facetas';
import { FACETAS_LISTADO } from './filtrosInteracciones';

const interacciones = generarInteracciones();
const ctx = { interacciones };
/** Campos que jamás deben salir: personales o reservados. */
const PROHIBIDOS = ['historial', 'usuario', 'usuarios', 'correo', 'email', 'documento', 'telefono', 'clave', 'token', 'origen', 'comentario'];

describe('catálogo de datos abiertos', () => {
  it('trae los seis conjuntos pedidos', () => {
    expect(CONJUNTOS.map((c) => c.id)).toEqual(['interacciones', 'aliados', 'instrumentos', 'entidades', 'indices', 'oportunidades']);
  });
  it.each(CONJUNTOS.map((c) => [c.id, c] as const))('%s: descripción, campos con tipo, frecuencia, filtros y licencia', (_id, c) => {
    expect(c.nombre.length).toBeGreaterThan(5);
    expect(c.descripcion.length).toBeGreaterThan(30);
    expect(c.frecuencia).toBeTruthy();
    expect(c.campos.length).toBeGreaterThan(3);
    for (const k of c.campos) { expect(['texto', 'numero', 'fecha', 'lista']).toContain(k.tipo); expect(k.descripcion.length).toBeGreaterThan(5); }
    expect(new Set(c.campos.map((k) => k.nombre)).size).toBe(c.campos.length);
  });
  it('la licencia es abierta (CC BY 4.0) y hay fecha de corte', () => {
    expect(LICENCIA.sigla).toBe('CC BY 4.0');
    expect(LICENCIA.url).toMatch(/creativecommons\.org\/licenses\/by\/4\.0/);
    expect(FECHA_CORTE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it.each(CONJUNTOS.map((c) => [c.id, c] as const))('%s: cada fila trae exactamente los campos declarados, con su tipo', (_id, c) => {
    const filas = c.filas(ctx);
    expect(filas.length).toBeGreaterThan(0);
    const esperado = c.campos.map((k) => k.nombre).sort();
    for (const f of filas.slice(0, 300)) {
      expect(Object.keys(f).sort()).toEqual(esperado);
      for (const k of c.campos) {
        const v = f[k.nombre];
        if (v === null) continue;
        if (k.tipo === 'numero') expect(typeof v).toBe('number');
        else expect(typeof v).toBe('string');
        if (k.tipo === 'fecha') expect(v).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });
  it('ningún campo personal o reservado sale en ningún conjunto', () => {
    for (const c of CONJUNTOS) {
      for (const k of c.campos) expect(PROHIBIDOS, `${c.id}.${k.nombre}`).not.toContain(k.nombre);
      const texto = JSON.stringify(c.filas(ctx).slice(0, 2000));
      expect(texto, c.id).not.toMatch(/"historial"|"usuario"|@[a-z0-9-]+\.[a-z]{2,}/i);
    }
  });
  it('las interacciones no filtran los nombres de personas del historial', () => {
    const nombres = new Set(interacciones.flatMap((i) => i.historial.map((h) => h.usuario)).filter(Boolean));
    const salida = JSON.stringify(conjuntoPorId.get('interacciones')!.filas(ctx));
    for (const n of nombres) expect(salida).not.toContain(n);
  });
  it('los conjuntos derivados cuadran con los datos', () => {
    expect(conjuntoPorId.get('interacciones')!.filas(ctx)).toHaveLength(interacciones.length);
    expect(conjuntoPorId.get('instrumentos')!.filas(ctx)).toHaveLength(interacciones.filter((i) => i.tipoInstrumento !== 'Sin tipo de instrumento').length);
    const ent = conjuntoPorId.get('entidades')!.filas(ctx);
    expect(ent.reduce((s, f) => s + Number(f.interacciones), 0)).toBe(interacciones.length);
  });
});

describe('qué porcentaje de lo no reservado está en formato abierto (indicador 3)', () => {
  it('todos los conjuntos no reservados se publican en CSV y JSON', () => {
    const a = resumenApertura();
    expect(a).toMatchObject({ abiertos: 6, noReservados: 6, porcentaje: 100, formatos: ['CSV', 'JSON'] });
    expect(a.reservados).toBe(NO_PUBLICADOS.length);
  });
  it('lo que no se publica es personal o reservado y tiene su motivo', () => {
    expect(NO_PUBLICADOS.length).toBeGreaterThanOrEqual(3);
    for (const n of NO_PUBLICADOS) { expect(n.nombre).toBeTruthy(); expect(n.motivo.length).toBeGreaterThan(10); }
  });
});

describe('formatos de descarga', () => {
  const c = conjuntoPorId.get('entidades')!;
  const filas = c.filas(ctx);
  it('CSV con encabezado, UTF-8 con BOM y una fila por registro', () => {
    const csv = aCsvAbierto(c, filas);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const lineas = csv.trim().split('\r\n');
    expect(lineas[0].replace('﻿', '')).toBe('id,nombre,sigla,sector,interacciones');
    expect(lineas).toHaveLength(filas.length + 1);
  });
  it('el CSV escapa comas, comillas y saltos de línea', () => {
    const falso = { ...c, campos: [{ nombre: 'a', tipo: 'texto' as const, descripcion: 'x' }, { nombre: 'b', tipo: 'numero' as const, descripcion: 'x' }] };
    expect(aCsvAbierto(falso, [{ a: 'uno, dos "tres"\ncuatro', b: null }])).toBe('﻿a,b\r\n"uno, dos ""tres""\ncuatro",\r\n');
  });
  it('JSON con conjunto, fecha de corte, licencia, total y datos', () => {
    const j = JSON.parse(aJson(c, filas));
    expect(j).toMatchObject({ conjunto: 'entidades', fecha_corte: FECHA_CORTE, licencia: 'CC BY 4.0', total: filas.length });
    expect(j.datos).toHaveLength(filas.length);
  });
});

describe('filtros (los mismos de la interfaz)', () => {
  const interac = conjuntoPorId.get('interacciones')!;
  const cuenta = (params: Record<string, string>) => filasDe(interac, ctx, params).length;
  const enInterfaz = (sel: Record<string, string[]>) => facetar(interacciones, FACETAS_LISTADO, sel).resultado.length;

  it('año', () => expect(cuenta({ anio: '2025' })).toBe(enInterfaz({ anio: ['2025'] })));
  it('varios años (o)', () => expect(cuenta({ anio: '2024,2025' })).toBe(enInterfaz({ anio: ['2024', '2025'] })));
  it('región, con sinónimos', () => {
    expect(cuenta({ region: 'Asia y Pacífico' })).toBe(enInterfaz({ region: ['Asia y Pacífico'] }));
    expect(cuenta({ region: 'Asia' })).toBe(cuenta({ region: 'Asia y Pacífico' }));
    expect(cuenta({ region: 'Latinoamérica' })).toBe(enInterfaz({ region: ['América Latina y el Caribe'] }));
    expect(cuenta({ region: 'multilateral' })).toBe(enInterfaz({ region: ['Multilateral'] }));
  });
  it('país, por nombre o por código ISO', () => {
    expect(cuenta({ pais: 'Japón' })).toBe(enInterfaz({ pais: ['392'] }));
    expect(cuenta({ pais: '392' })).toBe(cuenta({ pais: 'japon' }));
  });
  it('sector, entidad (sigla, nombre o código), estado de ejecución y flujo', () => {
    expect(cuenta({ sector: 'Movilidad' })).toBe(enInterfaz({ sector: ['Movilidad'] }));
    expect(cuenta({ entidad: 'CDRI' })).toBe(enInterfaz({ entidad: ['EN-01'] })); // incluye a las que participan, como la interfaz
    expect(cuenta({ entidad: 'EN-01' })).toBe(cuenta({ entidad: 'CDRI' }));
    expect(cuenta({ estado: 'vigente' })).toBe(enInterfaz({ estado: ['Vigente'] }));
    expect(cuenta({ flujo: 'APROBADA' })).toBe(enInterfaz({ flujo: ['APROBADA'] }));
    expect(cuenta({ flujo: 'Aprobada' })).toBe(cuenta({ flujo: 'APROBADA' }));
  });
  it('filtros distintos se combinan con «y»', () => {
    expect(cuenta({ anio: '2025', region: 'Asia', sector: 'Educación' })).toBe(enInterfaz({ anio: ['2025'], region: ['Asia y Pacífico'], sector: ['Educación'] }));
  });
  it('errores claros: parámetro desconocido, filtro que el conjunto no admite y valores inválidos', () => {
    const falla = (c: typeof interac, params: Record<string, string>) => { try { crearFiltro(c, params); return null; } catch (e) { return e as ErrorFiltro; } };
    expect(falla(interac, { color: 'rojo' })?.codigo).toBe('parametro_desconocido');
    expect(falla(conjuntoPorId.get('aliados')!, { anio: '2025' })?.codigo).toBe('filtro_no_soportado');
    expect(falla(interac, { anio: '25' })?.codigo).toBe('valor_invalido');
    expect(falla(interac, { region: 'Narnia' })?.codigo).toBe('valor_invalido');
    expect(falla(interac, { pais: 'Narnia' })?.codigo).toBe('valor_invalido');
    expect(falla(interac, { entidad: 'XYZ' })?.codigo).toBe('valor_invalido');
    expect(falla(interac, { flujo: 'inventado' })?.codigo).toBe('valor_invalido');
    expect(falla(interac, { anio: '' })?.codigo).toBe('valor_invalido');
  });
  it('en las oportunidades «estado» es el de la oferta', () => {
    const o = conjuntoPorId.get('oportunidades')!;
    const abiertas = filasDe(o, ctx, { estado: 'Abierta' });
    expect(abiertas.length).toBeGreaterThan(0);
    expect(abiertas.every((f) => f.estado === 'Abierta')).toBe(true);
  });
});
