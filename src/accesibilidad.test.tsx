// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { computeAccessibleName, computeAccessibleDescription } from 'dom-accessibility-api';
import { afterEach, describe, expect, it } from 'vitest';
import { generarInteracciones } from './data/seed';
import { abrirTodo, controlesSinNombre, idsRepetidos, referenciasRotas } from './pruebas/nombres';
import { renderizarRuta, type Perfil } from './pruebas/renderizar';

afterEach(() => cleanup());

const esperar = (re: RegExp) => screen.findByRole('heading', { level: 1, name: re }, { timeout: 5000 });
const porId = (id: string) => document.getElementById(id) as HTMLElement;

describe('formulario «Nueva interacción»: nombres accesibles', () => {
  // Los campos de las secciones 2 a 5 viven dentro de <details>: se abren para revisarlos todos.
  const CAMPOS: [string, RegExp][] = [
    ['nombre', /Nombre de la interacción/], ['descripcion', /Descripción/], ['tipoAccion', /Categoría/], ['tipoColaboracion', /Tipo de interacción/], ['tipoInstrumento', /Tipo de instrumento/],
    ['aliado', /Aliado internacional/], ['moneda', /Moneda del aporte/], ['valor', /Valor del aporte monetario/], ['noMonetario', /Aporte no monetario/],
    ['entidadId', /Entidad principal/], ['sectorEntidad', /Sector/], ['secundaria', /Otras entidades distritales participantes/],
    ['objetivoPDD', /Objetivo del Plan Distrital de Desarrollo/], ['programa', /Programa/], ['politica', /Política pública/], ['ods', /ODS/],
    ['estado', /Estado/], ['formalizacion', /Formalización/], ['fechaInicio', /Fecha de inicio/], ['fechaFin', /Fecha de finalización/], ['avance', /Avance/],
  ];

  it('cada campo tiene el nombre de su etiqueta visible', async () => {
    renderizarRuta('/app/interacciones/nueva', 'funcionario');
    await esperar(/Nueva interacción/);
    abrirTodo();
    for (const [id, nombre] of CAMPOS) {
      const el = porId(id);
      expect(el, `no existe el campo #${id}`).toBeTruthy();
      expect(computeAccessibleName(el), `nombre accesible de #${id}`).toMatch(nombre);
    }
  });
  it('los dos checkboxes de «Características» y el sector tienen nombre', async () => {
    renderizarRuta('/app/interacciones/nueva', 'funcionario');
    await esperar(/Nueva interacción/);
    abrirTodo();
    const checks = Array.from(document.querySelectorAll('input[type=checkbox]'));
    expect(checks).toHaveLength(2);
    expect(checks.map((c) => computeAccessibleName(c))).toEqual([expect.stringMatching(/acompañamiento de la Consejería/), expect.stringMatching(/aplicación o postulación/)]);
    expect(computeAccessibleName(porId('sectorEntidad'))).toMatch(/Sector/);
  });
  it('las descripciones (ayudas) quedan asociadas con aria-describedby', async () => {
    renderizarRuta('/app/interacciones/nueva', 'funcionario');
    await esperar(/Nueva interacción/);
    abrirTodo();
    for (const id of ['nombre', 'descripcion', 'aliado', 'valor', 'secundaria', 'tipoInstrumento', 'objetivoPDD']) {
      expect(computeAccessibleDescription(porId(id)), `descripción de #${id}`).not.toBe('');
    }
  });
  it('ningún control del formulario queda sin nombre, ni hay referencias rotas ni ids repetidos', async () => {
    renderizarRuta('/app/interacciones/nueva', 'funcionario');
    await esperar(/Nueva interacción/);
    abrirTodo();
    expect(controlesSinNombre()).toEqual([]);
    expect(referenciasRotas()).toEqual([]);
    expect(idsRepetidos()).toEqual([]);
  });
  it('mantiene la validación: aria-invalid, mensaje enlazado y foco en el primer error', async () => {
    renderizarRuta('/app/interacciones/nueva', 'funcionario');
    await esperar(/Nueva interacción/);
    abrirTodo();
    fireEvent.click(screen.getByRole('button', { name: /Enviar a revisión/ }));
    await waitFor(() => expect(porId('nombre').getAttribute('aria-invalid')).toBe('true'));
    expect(porId('nombre').getAttribute('aria-describedby')).toBe('nombre-err');
    expect(document.getElementById('nombre-err')?.textContent).toMatch(/al menos 5 caracteres/);
    expect(computeAccessibleDescription(porId('nombre'))).toMatch(/al menos 5 caracteres/);
    await waitFor(() => expect(document.activeElement?.id).toBe('nombre'), { timeout: 1500 });
    // los demás campos obligatorios también quedan marcados y enlazados a su mensaje
    for (const id of ['descripcion', 'tipoAccion', 'objetivoPDD', 'estado', 'fechaInicio', 'avance']) {
      expect(porId(id).getAttribute('aria-invalid'), `#${id} aria-invalid`).toBe('true');
      expect(porId(id).getAttribute('aria-describedby'), `#${id} describedby`).toBe(`${id}-err`);
      expect(document.getElementById(`${id}-err`), `mensaje de #${id}`).toBeTruthy();
    }
  });
  it('los campos obligatorios se anuncian como requeridos', async () => {
    renderizarRuta('/app/interacciones/nueva', 'funcionario');
    await esperar(/Nueva interacción/);
    abrirTodo();
    for (const id of ['nombre', 'descripcion', 'tipoAccion', 'objetivoPDD', 'estado', 'formalizacion', 'fechaInicio', 'fechaFin', 'avance']) {
      expect(porId(id).getAttribute('aria-required'), `#${id}`).toBe('true');
    }
  });
});

describe('ningún control sin nombre accesible en las demás pantallas', () => {
  const enProceso = generarInteracciones().find((i) => i.flujo !== 'APROBADA')!;
  const aprobada = generarInteracciones().find((i) => i.flujo === 'APROBADA')!;
  const pantallas: [string, string, Perfil, RegExp][] = [
    ['inicio', '/', 'publico', /Resumen de la actividad/],
    ['inicio con sesión', '/', 'admin', /Resumen de la actividad/],
    ['interacciones', '/interacciones', 'publico', /^Interacciones$/],
    ['detalle (aprobada)', `/interacciones/${aprobada.id}`, 'publico', /./],
    ['detalle (en proceso)', `/interacciones/${enProceso.id}`, 'admin', /./],
    ['oportunidades', '/oportunidades', 'publico', /Oportunidades/],
    ['datos abiertos', '/datos-abiertos', 'publico', /Datos abiertos y API pública/],
    ['buzón de sugerencias', '/buzon', 'publico', /Buzón de sugerencias/],
    ['registro de interesados', '/registro', 'publico', /Registro de organizaciones/],
    ['buzón interno', '/app/buzon', 'admin', /Buzón de sugerencias/],
    ['actualidad', '/actualidad', 'publico', /./],
    ['índices', '/indices', 'publico', /./],
    ['tipología', '/tipologia', 'publico', /./],
    ['acerca', '/acerca', 'publico', /./],
    ['ingresar', '/ingresar', 'publico', /Iniciar sesión/],
    ['reportes', '/app/reportes', 'funcionario', /Reportes/],
    ['¿con quién conversar?', '/app/relacionamiento', 'funcionario', /Con quién conversar/],
    ['manual', '/app/manual', 'funcionario', /Manual/],
    ['vigía', '/app/vigia', 'admin', /Hallazgos/],
    ['tendencias y patrones', '/app/tendencias', 'admin', /Tendencias/],
    ['uso de la plataforma', '/app/uso', 'admin', /Uso de la plataforma/],
    ['catálogos y usuarios', '/app/administracion', 'admin', /Catálogos/],
    ['editar interacción', `/app/interacciones/${enProceso.id}/editar`, 'admin', /Editar/],
  ];
  it.each(pantallas)('%s', async (_n, ruta, perfil, titulo) => {
    renderizarRuta(ruta, perfil);
    await esperar(titulo);
    await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
    abrirTodo();
    expect(controlesSinNombre()).toEqual([]);
    expect(referenciasRotas()).toEqual([]);
    expect(idsRepetidos()).toEqual([]);
  });
});
