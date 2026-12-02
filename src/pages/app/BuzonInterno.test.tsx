// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { crearAlmacenBuzon, enviarSugerencia, SUGERENCIAS_DEMO } from '../../lib/buzon';
import { controlesSinNombre, idsRepetidos, referenciasRotas } from '../../pruebas/nombres';
import { renderizarRuta } from '../../pruebas/renderizar';

afterEach(() => cleanup());
const h1 = (re: string | RegExp) => screen.findByRole('heading', { level: 1, name: re }, { timeout: 5000 });
const filas = () => within(screen.getByRole('table')).getAllByRole('row').slice(1);
const abrir = async () => { renderizarRuta('/app/buzon', 'admin', { consentimiento: 'rechazo' }); await h1('Buzón de sugerencias'); };

describe('buzón interno: quién entra', () => {
  it('sin sesión lleva al inicio de sesión', async () => { renderizarRuta('/app/buzon', 'publico'); await h1('Iniciar sesión'); });
  it('el enlace de entidad (funcionario) vuelve al inicio y no ve el enlace', async () => {
    renderizarRuta('/app/buzon', 'funcionario');
    await h1(/Resumen de la actividad internacional/);
    expect(screen.queryByRole('heading', { level: 1, name: 'Buzón de sugerencias' })).toBeNull();
    expect(Array.from(document.querySelectorAll('a[href]')).some((a) => a.getAttribute('href')?.includes('/app/buzon'))).toBe(false);
  });
  it('el administrador entra y ve el enlace en la barra de sesión', async () => {
    renderizarRuta('/', 'admin');
    await screen.findByText(/Gestionar interacciones/, {}, { timeout: 5000 });
    expect(Array.from(document.querySelectorAll('a[href]')).some((a) => a.getAttribute('href')?.includes('/app/buzon'))).toBe(true);
    cleanup();
    await abrir();
  });
  it('el público no ve el enlace interno en ninguna parte', async () => {
    renderizarRuta('/', 'publico');
    await screen.findAllByRole('navigation', {}, { timeout: 5000 });
    expect(Array.from(document.querySelectorAll('a[href]')).some((a) => a.getAttribute('href')?.includes('/app/buzon'))).toBe(false);
  });
});

describe('buzón interno: listado, estados y filtros', () => {
  it('muestra el aviso de vista interna, los contadores y los mensajes de ejemplo marcados como demostración', async () => {
    await abrir();
    expect(screen.getAllByRole('note').some((n) => /Vista interna para la Consejería y la Administración/.test(n.textContent ?? ''))).toBe(true);
    expect(filas()).toHaveLength(SUGERENCIAS_DEMO.length);
    expect(screen.getAllByText('demostración')).toHaveLength(SUGERENCIAS_DEMO.length);
    const k = document.querySelector('.kpis')!.textContent!;
    for (const t of [/Nuevos/, /En revisión/, /Respondidos/, /Total\s*6/]) expect(k).toMatch(t);
  });
  it('incluye los mensajes nuevos que llegan del buzón público', async () => {
    renderizarRuta('/app/buzon', 'admin', { consentimiento: 'rechazo' }); // el ayudante limpia el almacenamiento al montar: el mensaje se crea después
    await h1('Buzón de sugerencias');
    cleanup();
    const antes = crearAlmacenBuzon().listar().length;
    expect(enviarSugerencia({ tipo: 'Sugerencia', mensaje: 'Un mensaje nuevo de prueba para la lista.', correo: 'ana@ejemplo.com', acepta: true }).ok).toBe(true);
    expect(crearAlmacenBuzon().listar()).toHaveLength(antes + 1);
  });
  it('filtra por estado, por tipo y por texto, y dice cuántos hay', async () => {
    await abrir();
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: 'Respondido' } });
    await waitFor(() => expect(filas()).toHaveLength(SUGERENCIAS_DEMO.filter((s) => s.estado === 'Respondido').length));
    expect(screen.getByText(/mensajes con estos filtros/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Estado'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: 'Error en un dato' } });
    await waitFor(() => expect(filas()).toHaveLength(SUGERENCIAS_DEMO.filter((s) => s.tipo === 'Error en un dato').length));
    fireEvent.change(screen.getByLabelText('Tipo'), { target: { value: '' } });
    fireEvent.change(screen.getByLabelText('Buscar en el mensaje o el radicado'), { target: { value: 'diccionario' } });
    await waitFor(() => expect(filas()).toHaveLength(1));
    fireEvent.change(screen.getByLabelText('Buscar en el mensaje o el radicado'), { target: { value: 'zzzzqq' } });
    expect(await screen.findByText('No hay mensajes con estos filtros.')).toBeTruthy();
  });
  it('cambiar el estado de un mensaje se guarda y se anuncia', async () => {
    await abrir();
    const sel = screen.getByLabelText('Estado de BUZ-2026-D00001') as HTMLSelectElement;
    expect(sel.value).toBe('Nuevo');
    fireEvent.change(sel, { target: { value: 'En revisión' } });
    expect(await screen.findByText(/BUZ-2026-D00001 ahora está «En revisión»/)).toBeTruthy();
    expect(crearAlmacenBuzon().listar().find((s) => s.radicado === 'BUZ-2026-D00001')?.estado).toBe('En revisión');
  });
  it('trae «Copiar CSV de esta tabla» con su aviso', async () => {
    await abrir();
    fireEvent.click(screen.getByRole('button', { name: /Copiar CSV de esta tabla/ }));
    expect(await screen.findByText(/CSV copiado/)).toBeTruthy();
  });
  it('ningún control sin nombre, referencias rotas ni ids repetidos', async () => {
    await abrir();
    expect(controlesSinNombre()).toEqual([]);
    expect(referenciasRotas()).toEqual([]);
    expect(idsRepetidos()).toEqual([]);
  });
});
