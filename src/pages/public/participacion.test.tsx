// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { computeAccessibleDescription, computeAccessibleName } from 'dom-accessibility-api';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { almacenLocal } from '../../lib/analitica/rastreador';
import { crearAlmacenBuzon, CLAVE_BUZON } from '../../lib/buzon';
import { listarAlertasSimuladas, listarRegistros, registrar as registrarEnLib } from '../../lib/registro';
import { abrirTodo, controlesSinNombre, idsRepetidos, referenciasRotas } from '../../pruebas/nombres';
import { renderizarRuta } from '../../pruebas/renderizar';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
type Op = Parameters<typeof renderizarRuta>[2];
const abrir = async (ruta: string, titulo: RegExp, opciones: Op = { consentimiento: 'rechazo' }, perfil: Parameters<typeof renderizarRuta>[1] = 'publico') => {
  renderizarRuta(ruta, perfil, opciones);
  await screen.findByRole('heading', { level: 1, name: titulo }, { timeout: 5000 });
};
const porId = (id: string) => document.getElementById(id) as HTMLElement;
const escribir = (id: string, valor: string) => fireEvent.change(porId(id), { target: { value: valor } });
const enviarForm = (nombre: RegExp) => fireEvent.click(screen.getByRole('button', { name: nombre }));
const propios = () => crearAlmacenBuzon().listar().filter((s) => !s.demo);

async function llenarBuzon(extra: { correo?: string; mensaje?: string; acepta?: boolean } = {}) {
  escribir('bz-tipo', 'Error en un dato');
  escribir('bz-mensaje', extra.mensaje ?? 'El año de una interacción con Japón está mal registrado.');
  if (extra.correo) escribir('bz-correo', extra.correo);
  if (extra.acepta !== false) fireEvent.click(porId('bz-acepta'));
}

describe('buzón de sugerencias (público)', () => {
  it('es público y está en el pie de página y en la página de interacciones', async () => {
    await abrir('/buzon', /Buzón de sugerencias/);
    expect(Array.from(document.querySelectorAll('footer a')).some((a) => a.getAttribute('href')?.includes('/buzon'))).toBe(true);
    cleanup();
    renderizarRuta('/interacciones', 'publico', { consentimiento: 'rechazo' });
    await screen.findByRole('heading', { level: 1, name: 'Interacciones' }, { timeout: 5000 });
    expect(Array.from(document.querySelectorAll('main a')).some((a) => a.getAttribute('href')?.includes('/buzon'))).toBe(true);
  });
  it('los campos tienen nombre, ayuda enlazada y marcan los obligatorios', async () => {
    await abrir('/buzon', /Buzón de sugerencias/);
    expect(computeAccessibleName(porId('bz-tipo'))).toMatch(/Tipo de mensaje/);
    expect(computeAccessibleName(porId('bz-mensaje'))).toMatch(/^Mensaje/);
    expect(computeAccessibleName(porId('bz-correo'))).toMatch(/Correo electrónico \(opcional\)/);
    expect(computeAccessibleName(porId('bz-acepta'))).toMatch(/acepto el aviso de privacidad/);
    expect(computeAccessibleDescription(porId('bz-correo'))).toMatch(/Solo si quieres que te respondamos/);
    expect(computeAccessibleDescription(porId('bz-acepta'))).toMatch(/Ley 1581 de 2012/);
    for (const id of ['bz-tipo', 'bz-mensaje', 'bz-acepta']) expect(porId(id).getAttribute('aria-required')).toBe('true');
    expect(porId('bz-correo').getAttribute('aria-required')).toBeNull();
  });
  it('enviado vacío: errores accesibles en todos los obligatorios y foco en el primero', async () => {
    await abrir('/buzon', /Buzón de sugerencias/);
    enviarForm(/Enviar mensaje/);
    await waitFor(() => expect(porId('bz-tipo').getAttribute('aria-invalid')).toBe('true'));
    for (const id of ['bz-tipo', 'bz-mensaje', 'bz-acepta']) {
      expect(porId(id).getAttribute('aria-invalid'), id).toBe('true');
      expect(porId(`${id}-err`), `mensaje de ${id}`).toBeTruthy();
      expect(porId(id).getAttribute('aria-describedby')).toBe(`${id}-err`);
      expect(computeAccessibleDescription(porId(id))).toBe(porId(`${id}-err`).textContent);
    }
    expect(porId('bz-correo').getAttribute('aria-invalid')).toBe('false');
    await waitFor(() => expect(document.activeElement?.id).toBe('bz-tipo'));
    expect(propios()).toHaveLength(0);
  });
  it('el foco va al primer campo con error, no siempre al primero', async () => {
    await abrir('/buzon', /Buzón de sugerencias/);
    escribir('bz-tipo', 'Sugerencia');
    escribir('bz-mensaje', 'Un mensaje suficientemente largo.');
    escribir('bz-correo', 'correo-malo');
    enviarForm(/Enviar mensaje/);
    await waitFor(() => expect(document.activeElement?.id).toBe('bz-correo'));
    expect(porId('bz-correo-err').textContent).toMatch(/correo válido/);
  });
  it('sin aceptar el aviso de privacidad no se envía', async () => {
    await abrir('/buzon', /Buzón de sugerencias/);
    await llenarBuzon({ acepta: false });
    enviarForm(/Enviar mensaje/);
    await waitFor(() => expect(document.activeElement?.id).toBe('bz-acepta'));
    expect(porId('bz-acepta-err').textContent).toMatch(/aviso de privacidad/);
    expect(propios()).toHaveLength(0);
  });
  it('un envío válido da un radicado de demostración, guarda el mensaje y mueve el foco a la confirmación', async () => {
    await abrir('/buzon', /Buzón de sugerencias/);
    await llenarBuzon({ correo: 'ana@ejemplo.com' });
    enviarForm(/Enviar mensaje/);
    const gracias = await screen.findByRole('heading', { name: 'Recibimos tu mensaje' });
    await waitFor(() => expect(document.activeElement).toBe(gracias));
    const caja = gracias.closest('section')!;
    expect(caja.textContent).toMatch(/BUZ-\d{4}-\d{6}/);
    expect(caja.textContent).toMatch(/radicado de demostración/);
    expect(caja.getAttribute('role')).toBe('status');
    expect(propios()).toHaveLength(1);
    expect(propios()[0]).toMatchObject({ tipo: 'Error en un dato', correo: 'ana@ejemplo.com', estado: 'Nuevo' });
  });
  it('el campo trampa lleno simula éxito pero no guarda nada ni cuenta en la analítica', async () => {
    await abrir('/buzon', /Buzón de sugerencias/, { consentimiento: 'medicion' });
    await llenarBuzon();
    fireEvent.change(document.querySelector('input[name="sitio_web"]')!, { target: { value: 'robot' } });
    enviarForm(/Enviar mensaje/);
    await screen.findByRole('heading', { name: 'Recibimos tu mensaje' });
    expect(propios()).toHaveLength(0);
    expect(almacenLocal.consultar({ tipo: 'sugerencia' })).toEqual([]);
  });
  it('el campo trampa no se ve ni se puede enfocar con el teclado', async () => {
    await abrir('/buzon', /Buzón de sugerencias/);
    const trampa = document.querySelector('input[name="sitio_web"]') as HTMLInputElement;
    expect(trampa.tabIndex).toBe(-1);
    expect(trampa.closest('[aria-hidden="true"]')).toBeTruthy();
    expect(trampa.closest('.trampa')).toBeTruthy();
  });
  it('el cuarto mensaje de la sesión se frena con un aviso', async () => {
    await abrir('/buzon', /Buzón de sugerencias/);
    for (let i = 0; i < 3; i++) {
      await llenarBuzon({ mensaje: `Mensaje número ${i + 1} para probar el límite.` });
      enviarForm(/Enviar mensaje/);
      await screen.findByRole('heading', { name: 'Recibimos tu mensaje' });
      fireEvent.click(screen.getByRole('button', { name: 'Enviar otro mensaje' }));
    }
    await llenarBuzon({ mensaje: 'El cuarto mensaje ya no debe pasar.' });
    enviarForm(/Enviar mensaje/);
    expect((await screen.findByRole('alert')).textContent).toMatch(/Ya enviaste 3 mensajes en la última hora/);
    expect(propios()).toHaveLength(3);
  });
  it('la analítica cuenta el mensaje y su tipo, nunca el texto ni el correo; sin consentimiento no cuenta nada', async () => {
    await abrir('/buzon', /Buzón de sugerencias/, { consentimiento: 'medicion' });
    await llenarBuzon({ correo: 'ana@ejemplo.com', mensaje: 'Mi cédula es 1020304050 y mi correo ana@ejemplo.com.' });
    enviarForm(/Enviar mensaje/);
    await screen.findByRole('heading', { name: 'Recibimos tu mensaje' });
    const [e] = almacenLocal.consultar({ tipo: 'sugerencia' });
    expect(e.datos).toEqual({ tipo: 'Error en un dato' });
    expect(JSON.stringify(almacenLocal.consultar())).not.toMatch(/1020304050|ana@ejemplo|cédula/);
    cleanup();
    await abrir('/buzon', /Buzón de sugerencias/, { consentimiento: 'rechazo' });
    await llenarBuzon();
    enviarForm(/Enviar mensaje/);
    await screen.findByRole('heading', { name: 'Recibimos tu mensaje' });
    expect(almacenLocal.consultar()).toEqual([]);
    expect(localStorage.getItem(CLAVE_BUZON)).toBeTruthy(); // el mensaje sí se guarda (es el propósito del buzón)
  });
  it('ningún control sin nombre, referencias rotas ni ids repetidos', async () => {
    await abrir('/buzon', /Buzón de sugerencias/);
    abrirTodo();
    expect(controlesSinNombre()).toEqual([]);
    expect(referenciasRotas()).toEqual([]);
    expect(idsRepetidos()).toEqual([]);
  });
});

async function llenarRegistro(extra: { intereses?: string[]; correo?: string } = {}) {
  escribir('rg-nombre', 'Universidad de Prueba');
  escribir('rg-tipo', 'Universidad o centro de investigación');
  escribir('rg-pais', 'Japón');
  for (const t of extra.intereses ?? ['Educación']) fireEvent.click(screen.getByRole('checkbox', { name: t }));
  escribir('rg-correo', extra.correo ?? 'contacto@u.edu');
  fireEvent.click(porId('rg-acepta'));
}

describe('registro opcional de interesados', () => {
  it('es público, es opcional y está en el pie de página y en la página de oportunidades', async () => {
    await abrir('/registro', /Registro de organizaciones y personas interesadas/);
    expect(document.body.textContent).toMatch(/Es opcional: sin registrarte puedes consultar toda la información/);
    expect(Array.from(document.querySelectorAll('footer a')).some((a) => a.getAttribute('href')?.includes('/registro'))).toBe(true);
    cleanup();
    renderizarRuta('/oportunidades', 'publico', { consentimiento: 'rechazo' });
    await screen.findByRole('heading', { level: 1, name: 'Oportunidades' }, { timeout: 5000 });
    expect(Array.from(document.querySelectorAll('main a')).some((a) => a.getAttribute('href')?.includes('/registro'))).toBe(true);
  });
  it('los campos tienen nombre, el grupo de temas tiene leyenda y los obligatorios se anuncian', async () => {
    await abrir('/registro', /Registro de organizaciones/);
    expect(computeAccessibleName(porId('rg-nombre'))).toMatch(/Nombre de la organización/);
    expect(computeAccessibleName(porId('rg-correo'))).toMatch(/Correo electrónico/);
    expect(computeAccessibleName(porId('rg-acepta'))).toMatch(/Autorizo el tratamiento de mis datos/);
    expect(screen.getByRole('group', { name: /Temas de interés/ })).toBeTruthy();
    for (const id of ['rg-nombre', 'rg-tipo', 'rg-pais', 'rg-correo', 'rg-acepta', 'rg-intereses']) expect(porId(id).getAttribute('aria-required'), id).toBe('true');
  });
  it('enviado vacío: errores accesibles en todos los campos y foco en el primero', async () => {
    await abrir('/registro', /Registro de organizaciones/);
    enviarForm(/Registrarme/);
    await waitFor(() => expect(document.activeElement?.id).toBe('rg-nombre'));
    for (const id of ['rg-nombre', 'rg-tipo', 'rg-pais', 'rg-correo', 'rg-acepta', 'rg-intereses']) {
      expect(porId(id).getAttribute('aria-invalid'), id).toBe('true');
      expect(porId(`${id}-err`), `mensaje de ${id}`).toBeTruthy();
      expect(porId(id).getAttribute('aria-describedby')).toBe(`${id}-err`);
    }
    expect(listarRegistros()).toEqual([]);
  });
  it('si solo falta el tema, el foco va al primer tema', async () => {
    await abrir('/registro', /Registro de organizaciones/);
    await llenarRegistro({ intereses: [] });
    enviarForm(/Registrarme/);
    await waitFor(() => expect(document.activeElement?.getAttribute('type')).toBe('checkbox'));
    expect(porId('rg-intereses-err').textContent).toMatch(/al menos un tema/);
    expect(listarRegistros()).toEqual([]);
  });
  it('un registro válido se guarda, enfoca la confirmación y muestra la alerta que recibiría', async () => {
    await abrir('/registro', /Registro de organizaciones/);
    await llenarRegistro({ intereses: ['Educación', 'Salud'] });
    enviarForm(/Registrarme/);
    const gracias = await screen.findByRole('heading', { name: 'Quedaste registrado' });
    await waitFor(() => expect(document.activeElement).toBe(gracias));
    expect(listarRegistros()).toHaveLength(1);
    expect(listarRegistros()[0]).toMatchObject({ nombre: 'Universidad de Prueba', pais: 'Japón', intereses: ['Educación', 'Salud'], correo: 'contacto@u.edu' });
    const vista = screen.getByLabelText('Vista previa de la alerta');
    expect(vista.textContent).toMatch(/Para: contacto@u\.edu/);
    expect(vista.textContent).toMatch(/Asunto: GLOBO: \d+ oportunidades? abiertas? en tus temas/);
    expect(document.body.textContent).toMatch(/no se envía ningún correo/);
  });
  it('«Simular el envío» no usa la red ni manda correos: solo anota la alerta', async () => {
    const fetchEspia = vi.fn();
    vi.stubGlobal('fetch', fetchEspia);
    const xhr = vi.spyOn(XMLHttpRequest.prototype, 'send');
    await abrir('/registro', /Registro de organizaciones/);
    await llenarRegistro();
    enviarForm(/Registrarme/);
    await screen.findByRole('heading', { name: 'Quedaste registrado' });
    fireEvent.click(screen.getByRole('button', { name: 'Simular el envío de la alerta' }));
    expect(await screen.findByText('Alerta simulada: no se envió ningún correo.')).toBeTruthy();
    expect(listarAlertasSimuladas()).toHaveLength(1);
    expect(fetchEspia).not.toHaveBeenCalled();
    expect(xhr).not.toHaveBeenCalled();
    expect(screen.getByText(/Alertas simuladas en este navegador: 1\./)).toBeTruthy();
  });
  it('la analítica cuenta el registro y su tipo, sin nombre ni correo', async () => {
    await abrir('/registro', /Registro de organizaciones/, { consentimiento: 'medicion' });
    await llenarRegistro();
    enviarForm(/Registrarme/);
    await screen.findByRole('heading', { name: 'Quedaste registrado' });
    const [e] = almacenLocal.consultar({ tipo: 'registro' });
    expect(e.datos).toEqual({ tipo: 'Universidad o centro de investigación' });
    expect(JSON.stringify(almacenLocal.consultar())).not.toMatch(/Universidad de Prueba|contacto@u\.edu/);
  });
  it('alimenta el indicador 5 en «Uso de la plataforma» (fuente real)', async () => {
    renderizarRuta('/app/uso', 'admin', { consentimiento: 'rechazo' }); // este ayudante limpia el almacenamiento: el registro va después
    await screen.findByRole('heading', { level: 1, name: 'Uso de la plataforma' }, { timeout: 5000 });
    expect(registrarEnLib({ nombre: 'Universidad de Prueba', tipo: 'Universidad o centro de investigación', pais: 'Japón', intereses: ['Educación'], correo: 'contacto@u.edu', acepta: true }).ok).toBe(true);
    fireEvent.click(screen.getByLabelText('Medición real de este navegador'));
    const fila = () => within(document.querySelector('section[aria-labelledby="uso-indicadores"]') as HTMLElement).getByText(/5\. Usuarios registrados y recurrentes/).closest('tr')!;
    await waitFor(() => expect(fila().textContent).toMatch(/1 registrados/));
    expect(fila().textContent).toMatch(/Medido/);
  });
  it('ningún control sin nombre, referencias rotas ni ids repetidos', async () => {
    await abrir('/registro', /Registro de organizaciones/);
    expect(controlesSinNombre()).toEqual([]);
    expect(referenciasRotas()).toEqual([]);
    expect(idsRepetidos()).toEqual([]);
  });
});
