import { describe, expect, it } from 'vitest';
import { noticiasDeApi } from './noticiasRadar';

const base = {
  id: 'RD-1', fecha: '2026-12-01', hora: '07:00', titular: 'Bogotá y Seúl firman acuerdo', resumen: 'r', ambito: 'Ciudades y redes', senal: 'oportunidad',
  paises: ['410'], aliados: [], lectura: 'l', fuente: { nombre: 'Noticias ONU', url: 'https://news.un.org/es/story/1', tipo: 'nota' },
  imagen: 'https://news.un.org/a.jpg', imagenAlt: 'a', url: 'https://news.un.org/es/story/1', simulada: false, origen: 'radar',
};

describe('noticias del radar que llegan del servidor', () => {
  it('acepta las válidas y las ordena de la más reciente a la más antigua', () => {
    const r = noticiasDeApi({ noticias: [{ ...base, id: 'a', fecha: '2026-11-30' }, { ...base, id: 'b' }] });
    expect(r.map((n) => n.id)).toEqual(['b', 'a']);
    expect(r[0]).toMatchObject({ simulada: false, origen: 'radar', url: 'https://news.un.org/es/story/1' });
  });
  it('descarta las que no tienen la forma esperada', () => {
    const malas = [
      { ...base, ambito: 'Inventado' }, { ...base, senal: 'alarma' }, { ...base, fecha: 'ayer' }, { ...base, titular: 3 },
      { ...base, fuente: { nombre: 'X', url: 'http://inseguro.org' } }, null, 'texto',
    ];
    expect(noticiasDeApi({ noticias: malas })).toEqual([]);
    expect(noticiasDeApi({})).toEqual([]);
  });
  it('no deja pasar enlaces ni imágenes que no sean https', () => {
    const [n] = noticiasDeApi({ noticias: [{ ...base, url: 'javascript:alert(1)', imagen: 'http://x.org/a.jpg' }] });
    expect(n.url).toBeUndefined();
    expect(n.imagen).toBe('');
  });
});
