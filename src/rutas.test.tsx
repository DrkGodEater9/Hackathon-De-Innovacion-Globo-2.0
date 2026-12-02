// @vitest-environment jsdom
import { cleanup, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { renderizarRuta } from './pruebas/renderizar';

afterEach(() => cleanup());

const h1 = (nombre: string | RegExp) => screen.findByRole('heading', { level: 1, name: nombre }, { timeout: 5000 });
const sinH1 = (nombre: string | RegExp) => expect(screen.queryByRole('heading', { level: 1, name: nombre })).toBeNull();
const enlacesA = (fragmento: string) => Array.from(document.querySelectorAll('a[href]')).filter((a) => (a.getAttribute('href') ?? '').includes(fragmento));

describe('«¿Con quién conversar?» (/app/relacionamiento): solo con sesión', () => {
  it('sin sesión redirige al inicio de sesión y no muestra la página', async () => {
    renderizarRuta('/app/relacionamiento', 'publico');
    await h1('Iniciar sesión');
    sinH1('¿Con quién conversar?');
  });
  it.each([['funcionario' as const], ['admin' as const]])('con sesión de %s sí se ve', async (perfil) => {
    renderizarRuta('/app/relacionamiento', perfil);
    await h1('¿Con quién conversar?');
  });
  it('el público no ve el enlace en el menú del inicio ni en las demás páginas públicas', async () => {
    for (const ruta of ['/', '/interacciones', '/oportunidades', '/actualidad', '/indices', '/acerca']) {
      const { unmount } = renderizarRuta(ruta, 'publico');
      await screen.findAllByRole('navigation', {}, { timeout: 5000 });
      expect(enlacesA('relacionamiento'), `enlace visible para el público en ${ruta}`).toHaveLength(0);
      unmount();
    }
  });
  it.each([['funcionario' as const], ['admin' as const]])('con sesión de %s el enlace aparece en el menú de sesión', async (perfil) => {
    renderizarRuta('/', perfil);
    await screen.findByText(/Gestionar interacciones/, {}, { timeout: 5000 });
    expect(enlacesA('/app/relacionamiento').length).toBeGreaterThan(0);
  });
});

describe('rutas internas: quién entra a qué', () => {
  const internas = ['/app/interacciones/nueva', '/app/reportes', '/app/relacionamiento', '/app/manual', '/app/vigia', '/app/tendencias', '/app/uso', '/app/buzon', '/app/administracion'];
  it.each(internas)('sin sesión, %s lleva al inicio de sesión', async (ruta) => {
    renderizarRuta(ruta, 'publico');
    await h1('Iniciar sesión');
  });

  const soloAdmin: [string, RegExp][] = [['/app/vigia', /Hallazgos para Bogotá/], ['/app/tendencias', /Tendencias y patrones/], ['/app/uso', /Uso de la plataforma/], ['/app/administracion', /Catálogos y usuarios/]];
  it.each(soloAdmin)('el funcionario no entra a %s (vuelve al inicio)', async (ruta, titulo) => {
    renderizarRuta(ruta, 'funcionario');
    await h1(/Resumen de la actividad internacional/);
    sinH1(titulo);
  });
  it.each(soloAdmin)('el administrador sí entra a %s', async (ruta, titulo) => {
    renderizarRuta(ruta, 'admin');
    await h1(titulo);
  });
  it('el funcionario sí entra a crear interacciones, reportes y manual', async () => {
    for (const [ruta, titulo] of [['/app/interacciones/nueva', /Nueva interacción/], ['/app/reportes', /Reportes/], ['/app/manual', /Manual/]] as const) {
      const { unmount } = renderizarRuta(ruta, 'funcionario');
      await h1(titulo);
      unmount();
    }
  });
});

describe('«Uso de la plataforma» (/app/uso)', () => {
  it('el enlace solo lo ve el administrador (junto a Tendencias)', async () => {
    renderizarRuta('/', 'admin');
    await screen.findByText(/Gestionar interacciones/, {}, { timeout: 5000 });
    expect(enlacesA('/app/uso').length).toBeGreaterThan(0);
    expect(enlacesA('/app/tendencias').length).toBeGreaterThan(0);
    cleanup();
    renderizarRuta('/', 'funcionario');
    await screen.findByText(/Gestionar interacciones/, {}, { timeout: 5000 });
    expect(enlacesA('/app/uso')).toHaveLength(0);
    cleanup();
    renderizarRuta('/', 'publico');
    await screen.findAllByRole('navigation', {}, { timeout: 5000 });
    expect(enlacesA('/app/uso')).toHaveLength(0);
  });
});

describe('consulta pública: se ve sin sesión, aprobadas o no', () => {
  it('/interacciones y el detalle de una interacción en proceso se pueden abrir sin sesión', async () => {
    renderizarRuta('/interacciones', 'publico');
    await h1('Interacciones');
    cleanup();
    const { generarInteracciones } = await import('./data/seed');
    const enProceso = generarInteracciones().find((i) => i.flujo !== 'APROBADA')!;
    renderizarRuta(`/interacciones/${enProceso.id}`, 'publico');
    await screen.findByRole('heading', { level: 1, name: enProceso.nombre }, { timeout: 5000 });
    expect(within(document.body).queryByText(/Iniciar sesión/i, { selector: 'h1' })).toBeNull();
  });
});
