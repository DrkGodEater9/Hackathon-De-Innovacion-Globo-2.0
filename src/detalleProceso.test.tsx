// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { generarInteracciones } from './data/seed';
import { renderizarRuta, type Perfil } from './pruebas/renderizar';

afterEach(() => cleanup());
const todas = generarInteracciones();
const NOTA = /Registro en proceso:/;

describe('detalle de una interacción: nota de «registro en proceso»', () => {
  const noAprobadas = (['BORRADOR', 'DEVUELTA', 'REVISION_CDRI', 'REVISION_ADMIN'] as const).map((f) => todas.find((i) => i.flujo === f)).filter(Boolean);

  it.each([['publico' as Perfil], ['funcionario' as Perfil], ['admin' as Perfil]])('en proceso, la ve el perfil %s (el público incluido)', async (perfil) => {
    for (const i of noAprobadas) {
      const { unmount } = renderizarRuta(`/interacciones/${i!.id}`, perfil);
      const nota = (await screen.findAllByRole('note', {}, { timeout: 5000 })).find((n) => NOTA.test(n.textContent ?? ''));
      expect(nota, `nota visible en ${i!.id}`).toBeTruthy();
      expect(nota!.textContent).toMatch(/Registro en proceso: aún no ha sido aprobado por la Consejería/);
      unmount();
    }
  });
  it('cubre los cuatro estados que no son «aprobada»', () => {
    expect(noAprobadas).toHaveLength(4);
  });
  it('una interacción aprobada no lleva la nota', async () => {
    const aprobada = todas.find((i) => i.flujo === 'APROBADA')!;
    renderizarRuta(`/interacciones/${aprobada.id}`, 'publico');
    await screen.findByRole('heading', { level: 1, name: aprobada.nombre }, { timeout: 5000 });
    expect(screen.queryByText(NOTA)).toBeNull();
  });
  it('no se oculta ningún registro: el público abre el detalle de cada estado y ve su título', async () => {
    for (const i of noAprobadas) {
      const { unmount } = renderizarRuta(`/interacciones/${i!.id}`, 'publico');
      await screen.findByRole('heading', { level: 1, name: i!.nombre }, { timeout: 5000 });
      unmount();
    }
  });
});
