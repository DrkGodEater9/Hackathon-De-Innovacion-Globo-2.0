// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CONJUNTOS } from '../../lib/datosAbiertos';
import { almacenLocal } from '../../lib/analitica/rastreador';
import { controlesSinNombre, idsRepetidos, referenciasRotas } from '../../pruebas/nombres';
import { renderizarRuta } from '../../pruebas/renderizar';

let contenidos: { nombre: string; tipo: string; texto: string }[] = [];
beforeEach(() => {
  contenidos = [];
  let ultimo: Blob | null = null;
  (URL as unknown as { createObjectURL: (b: Blob) => string }).createObjectURL = (b) => { ultimo = b; return 'blob:prueba'; };
  (URL as unknown as { revokeObjectURL: () => void }).revokeObjectURL = () => undefined;
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    // jsdom no trae Blob.text(): se lee con FileReader.
    const blob = ultimo as Blob, nombre = this.download;
    const lector = new FileReader();
    lector.onload = () => contenidos.push({ nombre, tipo: blob.type, texto: String(lector.result) });
    lector.readAsText(blob);
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const abrir = async (opciones: Parameters<typeof renderizarRuta>[2] = { consentimiento: 'rechazo' }, perfil: Parameters<typeof renderizarRuta>[1] = 'publico') => {
  renderizarRuta('/datos-abiertos', perfil, opciones);
  await screen.findByRole('heading', { level: 1, name: /Datos abiertos y API pública/ }, { timeout: 5000 });
};

describe('catálogo de datos abiertos (página pública)', () => {
  it('lista los seis conjuntos, cada uno con descripción, fecha de corte, frecuencia, licencia y campos', async () => {
    await abrir();
    const articulos = document.querySelectorAll('section[aria-labelledby="da-conjuntos"] article');
    expect(articulos).toHaveLength(6);
    for (const [i, c] of CONJUNTOS.entries()) {
      const a = articulos[i] as HTMLElement;
      expect(within(a).getByRole('heading', { name: c.nombre })).toBeTruthy();
      for (const t of [/Registros/, /Fecha de corte/, /Frecuencia de actualización/, /CC BY 4\.0/, /Formatos/, /Filtros de la API/]) expect(a.textContent).toMatch(t);
      expect(a.textContent).toContain(c.frecuencia);
      expect(a.querySelectorAll('details tbody tr')).toHaveLength(c.campos.length);
    }
  });
  it('dice cuántos conjuntos hay y qué porcentaje de lo no reservado está en formato abierto', async () => {
    await abrir();
    const texto = document.querySelector('.kpis')!.textContent!;
    expect(texto).toMatch(/Conjuntos publicados\s*6/);
    expect(texto).toMatch(/100 %/);
    expect(texto).toMatch(/6 de 6 conjuntos no reservados/);
  });
  it('explica que solo se publican datos no reservados y qué se deja por fuera', async () => {
    await abrir();
    expect(screen.getByRole('heading', { name: 'Lo que no se publica' }).closest('section')!.textContent).toMatch(/Datos personales \(Ley 1581 de 2012\)/);
    expect(document.body.textContent).toMatch(/Solo datos no reservados/);
  });
  it('cada conjunto tiene botones de descarga CSV y JSON con nombre propio', async () => {
    await abrir();
    for (const c of CONJUNTOS) {
      expect(screen.getByRole('button', { name: `Descargar CSV de ${c.nombre}` })).toBeTruthy();
      expect(screen.getByRole('button', { name: `Descargar JSON de ${c.nombre}` })).toBeTruthy();
    }
  });
  it('descargar genera el archivo (CSV o JSON), solo con datos no reservados', async () => {
    await abrir();
    fireEvent.click(screen.getByRole('button', { name: 'Descargar CSV de Entidades distritales' }));
    fireEvent.click(screen.getByRole('button', { name: 'Descargar JSON de Aliados internacionales' }));
    await waitFor(() => expect(contenidos).toHaveLength(2));
    const csv = contenidos.find((c) => c.nombre.endsWith('.csv'))!;
    expect(csv.nombre).toMatch(/^globo_entidades_2026-11-30\.csv$/);
    expect(csv.texto.replace('﻿', '').split('\r\n')[0]).toBe('id,nombre,sigla,sector,interacciones');
    const json = JSON.parse(contenidos.find((c) => c.nombre.endsWith('.json'))!.texto);
    expect(json).toMatchObject({ conjunto: 'aliados', licencia: 'CC BY 4.0' });
    expect(JSON.stringify(json)).not.toMatch(/historial|usuario|correo/);
    expect(await screen.findByText(/Descarga lista:/)).toBeTruthy();
  });
  it('cada descarga se cuenta en la analítica (solo con consentimiento)', async () => {
    await abrir({ consentimiento: 'medicion' });
    fireEvent.click(screen.getByRole('button', { name: 'Descargar CSV de Aliados internacionales' }));
    fireEvent.click(screen.getByRole('button', { name: 'Descargar JSON de Oportunidades internacionales' }));
    await waitFor(() => expect(almacenLocal.consultar({ tipo: 'descarga' })).toHaveLength(2));
    expect(almacenLocal.consultar({ tipo: 'descarga' }).map((e) => `${e.datos.recurso}:${e.datos.formato}`)).toEqual(['datos_abiertos_aliados:csv', 'datos_abiertos_oportunidades:json']);
    cleanup();
    await abrir({ consentimiento: 'rechazo' });
    fireEvent.click(screen.getByRole('button', { name: 'Descargar CSV de Aliados internacionales' }));
    await waitFor(() => expect(contenidos.length).toBeGreaterThan(0));
    expect(almacenLocal.consultar()).toEqual([]);
  });
});

describe('documentación de la API en la página', () => {
  it('trae URL base, versión, límite de uso, caché y paginación', async () => {
    await abrir();
    const api = document.querySelector('section[aria-labelledby="da-api"]')!.textContent!;
    for (const t of [/URL base/, /\/api\/v1/, /Versión/, /60 peticiones por minuto/, /X-RateLimit-Remaining/, /Cache-Control/, /ETag/, /If-None-Match/, /por_pagina/, /máximo 100/, /Sin escritura, sin datos de sesión/]) expect(api).toMatch(t);
  });
  it('lista todas las rutas y todos los filtros', async () => {
    await abrir();
    const rutas = screen.getByRole('region', { name: 'Rutas de la API' }).textContent!;
    for (const c of CONJUNTOS) expect(rutas).toContain(`/api/v1/${c.id}`);
    expect(rutas).toContain('/api/v1/openapi.json');
    const filtros = screen.getByRole('region', { name: 'Filtros de la API' }).textContent!;
    for (const f of ['anio', 'region', 'pais', 'sector', 'entidad', 'estado', 'flujo']) expect(filtros).toContain(f);
  });
  it('trae ejemplos con curl y con JavaScript, y un botón para copiar cada uno', async () => {
    await abrir();
    expect(screen.getByLabelText('Ejemplo con curl').textContent).toMatch(/^curl ".*\/api\/v1\/interacciones\?anio=2025&region=Asia/);
    expect(screen.getByLabelText('Ejemplo con JavaScript').textContent).toMatch(/await fetch\(".*\/api\/v1\/interacciones/);
    expect(screen.getByRole('button', { name: 'Copiar ejemplo con curl' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Copiar ejemplo con javascript' }));
    expect(await screen.findByText('Copiado.')).toBeTruthy();
  });
  it('describe los errores (400, 404, 405 y 429) y muestra la especificación OpenAPI', async () => {
    await abrir();
    const errores = screen.getByRole('region', { name: 'Errores de la API' }).textContent!;
    for (const t of ['parametro_desconocido', 'filtro_no_soportado', 'valor_invalido', 'no_encontrado', 'metodo_no_permitido', 'demasiadas_peticiones', 'Retry-After']) expect(errores).toContain(t);
    const spec = JSON.parse(screen.getByLabelText('Especificación OpenAPI').textContent!);
    expect(spec.openapi).toMatch(/^3\./);
    expect(Object.keys(spec.paths)).toHaveLength(8);
    expect(screen.getByRole('link', { name: /Abrir \/api\/v1\/openapi\.json/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copiar la especificación OpenAPI' })).toBeTruthy();
  });
});

describe('acceso y accesibilidad', () => {
  it('está en el menú y en el pie, sin sesión', async () => {
    await abrir();
    const enlaces = Array.from(document.querySelectorAll('a[href*="datos-abiertos"]'));
    expect(enlaces.some((a) => a.closest('nav'))).toBe(true);
    expect(enlaces.some((a) => a.closest('footer'))).toBe(true);
  });
  it('es pública: se abre sin sesión y con cualquier perfil', async () => {
    await abrir({ consentimiento: 'rechazo' }, 'publico');
    cleanup();
    await abrir({ consentimiento: 'rechazo' }, 'funcionario');
  });
  it('ningún control sin nombre, referencias rotas ni ids repetidos', async () => {
    await abrir();
    document.querySelectorAll('details').forEach((d) => d.setAttribute('open', ''));
    expect(controlesSinNombre()).toEqual([]);
    expect(referenciasRotas()).toEqual([]);
    expect(idsRepetidos()).toEqual([]);
  });
});
