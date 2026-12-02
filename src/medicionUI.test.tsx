// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { leerConsentimiento } from './lib/analitica/consentimiento';
import { almacenLocal } from './lib/analitica/rastreador';
import { renderizarRuta } from './pruebas/renderizar';

afterEach(() => cleanup());
const claves = () => Array.from({ length: localStorage.length + sessionStorage.length }, (_, i) => (i < localStorage.length ? localStorage.key(i) : sessionStorage.key(i - localStorage.length))!);
const rastro = () => claves().filter((k) => k.startsWith('globo2.uso'));
const banner = () => screen.queryByRole('region', { name: /Medición de uso, sin datos personales/ });
const esperarPagina = () => screen.findAllByRole('navigation', {}, { timeout: 5000 });

describe('banner de medición', () => {
  it('aparece en el primer ingreso con «Solo medición» y «Rechazar», y no guarda nada todavía', async () => {
    renderizarRuta('/', 'publico');
    await esperarPagina();
    expect(banner()).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Solo medición' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Rechazar' })).toBeTruthy();
    expect(within(banner()!).getByRole('link', { name: /política de tratamiento de datos/i }).getAttribute('href')).toContain('/acerca#datos');
    expect(leerConsentimiento()).toBeNull();
    expect(rastro()).toEqual([]);
  });
  it('«Solo medición» guarda la decisión, cierra el banner y registra la página actual', async () => {
    renderizarRuta('/acerca', 'publico');
    await esperarPagina();
    fireEvent.click(screen.getByRole('button', { name: 'Solo medición' }));
    await waitFor(() => expect(banner()).toBeNull());
    expect(leerConsentimiento()).toBe('medicion');
    await waitFor(() => expect(almacenLocal.consultar().some((e) => e.tipo === 'vista' && e.ruta === '/acerca')).toBe(true));
  });
  it('«Rechazar» cierra el banner y no deja ningún rastro de medición', async () => {
    renderizarRuta('/acerca', 'publico');
    await esperarPagina();
    fireEvent.click(screen.getByRole('button', { name: 'Rechazar' }));
    await waitFor(() => expect(banner()).toBeNull());
    expect(leerConsentimiento()).toBe('rechazo');
    expect(rastro()).toEqual([]);
    expect(almacenLocal.consultar()).toEqual([]);
  });
  it('con la decisión ya tomada el banner no vuelve a salir', async () => {
    renderizarRuta('/', 'publico', { consentimiento: 'rechazo' });
    await esperarPagina();
    expect(banner()).toBeNull();
  });
  it('«Preferencias de medición» (pie de página) vuelve a preguntar, mueve el foco y borra lo guardado', async () => {
    renderizarRuta('/acerca', 'publico', { consentimiento: 'medicion' });
    await esperarPagina();
    await waitFor(() => expect(almacenLocal.consultar().length).toBeGreaterThan(0));
    fireEvent.click(screen.getByRole('button', { name: 'Preferencias de medición' }));
    await waitFor(() => expect(banner()).toBeTruthy());
    expect(leerConsentimiento()).toBeNull();
    expect(rastro()).toEqual([]);
    await waitFor(() => expect(document.activeElement?.id).toBe('banner-medicion-t'));
  });
  it('la política dice qué se mide, para qué, por cuánto tiempo y cómo rechazar', async () => {
    renderizarRuta('/acerca', 'publico', { consentimiento: 'rechazo' });
    const politica = await screen.findByRole('heading', { name: 'Política de tratamiento de datos' }, { timeout: 5000 });
    const seccion = politica.closest('section')!;
    for (const texto of [/Qué se mide/, /Para qué/, /Por cuánto tiempo/, /12 meses/, /Cómo rechazarla/, /Preferencias de medición/, /Ley 1581 de 2012/, /Google Analytics/, /Dirección IP/]) expect(seccion.textContent).toMatch(texto);
    expect(seccion.textContent).toMatch(/todas las interacciones, aprobadas o no/);
    expect(seccion.textContent).toMatch(/Decisión actual: rechazada/);
  });
});

describe('qué se registra al navegar (con consentimiento)', () => {
  it('la vista de página se guarda sin parámetros ni identificadores', async () => {
    renderizarRuta('/oportunidades?tema=Educaci%C3%B3n&q=beca', 'publico', { consentimiento: 'medicion' });
    await esperarPagina();
    await waitFor(() => expect(almacenLocal.consultar({ tipo: 'vista' }).map((e) => e.ruta)).toContain('/oportunidades'));
    expect(JSON.stringify(almacenLocal.consultar({ tipo: 'vista' }))).not.toMatch(/Educaci|beca/);
  });
  it('sin consentimiento, navegar no guarda nada', async () => {
    renderizarRuta('/oportunidades?q=beca', 'publico', { consentimiento: 'rechazo' });
    await esperarPagina();
    await new Promise((r) => setTimeout(r, 1300));
    expect(almacenLocal.consultar()).toEqual([]);
    expect(rastro()).toEqual([]);
  });
  it('un clic en un elemento con data-track guarda su nombre y la celda de la cuadrícula', async () => {
    renderizarRuta('/', 'publico', { consentimiento: 'medicion' });
    const enlace = (await screen.findAllByRole('link', { name: 'Actualidad' })).find((a) => a.getAttribute('data-track') === 'nav-actualidad')!;
    fireEvent.click(enlace, { clientX: 400, clientY: 50 });
    const [c] = almacenLocal.consultar({ tipo: 'clic' });
    expect(c.datos.id).toBe('nav-actualidad');
    expect(Number(c.datos.cx)).toBeGreaterThanOrEqual(0);
    expect(Number(c.datos.cx)).toBeLessThanOrEqual(9);
    expect(Number(c.datos.cy)).toBeGreaterThanOrEqual(0);
    expect(Number(c.datos.cy)).toBeLessThanOrEqual(9);
  });
  it('una búsqueda se guarda anonimizada y con su número de resultados, cuando la persona deja de escribir', async () => {
    renderizarRuta('/interacciones?q=Movilidad%20ana%40correo.com%201020304050', 'publico', { consentimiento: 'medicion' });
    await esperarPagina();
    await waitFor(() => expect(almacenLocal.consultar({ tipo: 'busqueda' })).toHaveLength(1), { timeout: 4000 });
    const [b] = almacenLocal.consultar({ tipo: 'busqueda' });
    expect(b.datos.texto).toBe('movilidad');
    expect(typeof b.datos.resultados).toBe('number');
    expect(b.ruta).toBe('/interacciones');
  });
  it('una búsqueda sin resultados queda con 0 (para la lista de «sin resultado»)', async () => {
    renderizarRuta('/interacciones?q=zzzxqwv', 'publico', { consentimiento: 'medicion' });
    await esperarPagina();
    await waitFor(() => expect(almacenLocal.consultar({ tipo: 'busqueda' })).toHaveLength(1), { timeout: 4000 });
    expect(almacenLocal.consultar({ tipo: 'busqueda' })[0].datos.resultados).toBe(0);
  });
});
