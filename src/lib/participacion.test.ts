// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { anotarEnvio, crearAlmacenBuzon, enviarSugerencia, MAX_ENVIOS_SESION, MAX_MENSAJE, puedeEnviar, SUGERENCIAS_DEMO, validarSugerencia, VENTANA_ENVIOS_MS } from './buzon';
import { puedeVerBuzon } from './permisos';
import { armarAlerta, listarAlertasSimuladas, listarRegistros, registrar, simularEnvio, validarRegistro, type EntradaRegistro, type Registro } from './registro';
import { OFERTAS } from './oferta';
import { USUARIOS_DEMO } from '../data/seed';

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });
const valida = { tipo: 'Sugerencia', mensaje: 'Me gustaría poder filtrar por tipo de aliado.', correo: '', acepta: true };

describe('buzón: validación', () => {
  it('un mensaje correcto no tiene errores (el correo es opcional)', () => {
    expect(validarSugerencia(valida)).toEqual({});
    expect(validarSugerencia({ ...valida, correo: 'ana@ejemplo.com' })).toEqual({});
  });
  it('exige tipo, mensaje de longitud válida, correo bien escrito si se da, y aceptar el aviso', () => {
    expect(validarSugerencia({ tipo: '', mensaje: '', correo: 'x', acepta: false })).toEqual({
      tipo: expect.stringMatching(/Selecciona el tipo/), mensaje: expect.stringMatching(/al menos 10 caracteres/), correo: expect.stringMatching(/correo válido/), acepta: expect.stringMatching(/aviso de privacidad/),
    });
    expect(validarSugerencia({ ...valida, mensaje: 'corto' }).mensaje).toBeTruthy();
    expect(validarSugerencia({ ...valida, mensaje: 'x'.repeat(MAX_MENSAJE + 1) }).mensaje).toMatch(/hasta 1000/);
    expect(validarSugerencia({ ...valida, tipo: 'Inventado' }).tipo).toBeTruthy();
    for (const mal of ['sin-arroba', 'a@b', 'a b@c.com']) expect(validarSugerencia({ ...valida, correo: mal }).correo).toBeTruthy();
  });
});

describe('buzón: envío, radicado y almacén', () => {
  const fecha = new Date('2026-12-01T10:00:00');
  it('guarda el mensaje con un radicado BUZ-AAAA-NNNNNN que va creciendo', () => {
    const almacen = crearAlmacenBuzon(localStorage, () => fecha);
    const a = enviarSugerencia(valida, { almacen, ahora: () => fecha });
    const b = enviarSugerencia({ ...valida, correo: 'ana@ejemplo.com' }, { almacen, ahora: () => fecha });
    expect(a.ok && a.sugerencia.radicado).toBe('BUZ-2026-000001');
    expect(b.ok && b.sugerencia.radicado).toBe('BUZ-2026-000002');
    expect(b.ok && b.sugerencia).toMatchObject({ estado: 'Nuevo', tipo: 'Sugerencia', correo: 'ana@ejemplo.com' });
    expect(a.ok && a.sugerencia.correo).toBeUndefined();
    expect(almacen.listar().filter((s) => !s.demo)).toHaveLength(2);
  });
  it('un envío inválido no se guarda y devuelve los errores', () => {
    const almacen = crearAlmacenBuzon();
    const r = enviarSugerencia({ ...valida, mensaje: '' }, { almacen });
    expect(r).toMatchObject({ ok: false, motivo: 'invalido' });
    expect(almacen.listar().filter((s) => !s.demo)).toHaveLength(0);
  });
  it('la lista incluye mensajes de ejemplo marcados como demostración, ordenados del más nuevo al más viejo', () => {
    const l = crearAlmacenBuzon(localStorage, () => fecha).listar();
    expect(l.filter((s) => s.demo)).toHaveLength(SUGERENCIAS_DEMO.length);
    expect(SUGERENCIAS_DEMO.every((s) => s.demo)).toBe(true);
    expect(l.map((s) => s.creada)).toEqual([...l].map((s) => s.creada).sort().reverse());
  });
  it('cambiar el estado se guarda, también en los de ejemplo, y rechaza radicados que no existen', () => {
    const almacen = crearAlmacenBuzon();
    const nueva = enviarSugerencia(valida, { almacen });
    const radicado = nueva.ok ? nueva.sugerencia.radicado : '';
    expect(almacen.cambiarEstado(radicado, 'En revisión')).toBe(true);
    expect(almacen.cambiarEstado('BUZ-2026-D00001', 'Respondido')).toBe(true);
    expect(almacen.cambiarEstado('BUZ-0000-X', 'Respondido')).toBe(false);
    const otra = crearAlmacenBuzon().listar();
    expect(otra.find((s) => s.radicado === radicado)?.estado).toBe('En revisión');
    expect(otra.find((s) => s.radicado === 'BUZ-2026-D00001')?.estado).toBe('Respondido');
  });
});

describe('buzón: protección contra el correo no deseado', () => {
  it('el campo trampa lleno parece un envío exitoso pero no guarda nada', () => {
    const almacen = crearAlmacenBuzon();
    const r = enviarSugerencia({ ...valida, trampa: 'http://spam.example' }, { almacen });
    expect(r).toMatchObject({ ok: true, descartada: true });
    expect(almacen.listar().filter((s) => !s.demo)).toHaveLength(0);
    expect(puedeEnviar().restantes).toBe(MAX_ENVIOS_SESION); // ni siquiera gasta el cupo
  });
  it('máximo 3 envíos por sesión cada hora; el cuarto se rechaza y no se guarda', () => {
    const almacen = crearAlmacenBuzon();
    const r = Array.from({ length: 4 }, () => enviarSugerencia(valida, { almacen }));
    expect(r.slice(0, 3).every((x) => x.ok)).toBe(true);
    expect(r[3]).toEqual({ ok: false, motivo: 'limite' });
    expect(almacen.listar().filter((s) => !s.demo)).toHaveLength(3);
  });
  it('el cupo se recupera pasada la hora y es por sesión (sessionStorage)', () => {
    const t0 = 1_000_000;
    for (let i = 0; i < 3; i++) anotarEnvio(sessionStorage, t0 + i);
    expect(puedeEnviar(sessionStorage, t0 + 100).permitido).toBe(false);
    expect(puedeEnviar(sessionStorage, t0 + VENTANA_ENVIOS_MS + 10).permitido).toBe(true);
    sessionStorage.clear();
    expect(puedeEnviar(sessionStorage, t0 + 100).permitido).toBe(true);
  });
});

describe('registro opcional: validación', () => {
  const ok: EntradaRegistro = { nombre: 'Universidad de Prueba', tipo: 'Universidad o centro de investigación', pais: 'Japón', intereses: ['Educación'], correo: 'contacto@u.edu', acepta: true };
  it('un registro correcto no tiene errores', () => expect(validarRegistro(ok)).toEqual({}));
  it('exige nombre, tipo, país, al menos un tema, correo válido y autorización', () => {
    expect(validarRegistro({ nombre: '', tipo: '', pais: '', intereses: [], correo: '', acepta: false })).toEqual({
      nombre: expect.any(String), tipo: expect.any(String), pais: expect.any(String), intereses: expect.stringMatching(/al menos un tema/), correo: expect.stringMatching(/Escribe un correo/), acepta: expect.stringMatching(/tratamiento de tus datos/),
    });
    expect(validarRegistro({ ...ok, correo: 'mal' }).correo).toMatch(/correo válido/);
    expect(validarRegistro({ ...ok, pais: 'Narnia' }).pais).toBeTruthy();
  });
  it('guarda el registro con id y correo en minúsculas, y los lista', () => {
    const r = registrar({ ...ok, correo: 'Contacto@U.EDU' }, new Date(Date.UTC(2026, 11, 1, 10, 0, 0)));
    expect(r.ok && r.registro).toMatchObject({ id: 'REG-00001', correo: 'contacto@u.edu', creado: '2026-12-01T10:00:00' });
    expect(listarRegistros()).toHaveLength(1);
    expect(registrar({ ...ok, acepta: false })).toMatchObject({ ok: false });
    expect(listarRegistros()).toHaveLength(1);
  });
});

describe('alertas de oportunidades: simuladas, sin enviar nada', () => {
  const reg: Registro = { id: 'REG-00001', creado: '2026-12-01T10:00:00', nombre: 'Ana', tipo: 'Persona (a título individual)', pais: 'Colombia', intereses: ['Educación', 'Salud'], correo: 'ana@ejemplo.com' };
  it('la alerta trae solo ofertas abiertas de los temas elegidos, las que cierran primero', () => {
    const a = armarAlerta(reg);
    expect(a.para).toBe('ana@ejemplo.com');
    expect(a.ofertas.length).toBeGreaterThan(0);
    expect(a.ofertas.length).toBeLessThanOrEqual(5);
    for (const o of a.ofertas) { expect(o.estado).not.toBe('Cerrada'); expect(o.temas.some((t) => reg.intereses.includes(t))).toBe(true); }
    expect(a.ofertas.map((o) => o.dias)).toEqual([...a.ofertas.map((o) => o.dias)].sort((x, y) => x - y));
    expect(a.asunto).toMatch(/oportunidades? abiertas? en tus temas/);
    expect(a.cuerpo.join(' ')).toContain(a.ofertas[0].n);
  });
  it('sin ofertas en sus temas lo dice con claridad', () => {
    const a = armarAlerta(reg, OFERTAS.filter((o) => !o.temas.length));
    expect(a.ofertas).toEqual([]);
    expect(a.asunto).toMatch(/no hay oportunidades abiertas/);
  });
  it('«enviar» solo anota en una bandeja local: no usa red', () => {
    const fetchEspia = vi.fn();
    const baliza = vi.fn();
    vi.stubGlobal('fetch', fetchEspia);
    Object.defineProperty(navigator, 'sendBeacon', { value: baliza, configurable: true });
    const s = simularEnvio(armarAlerta(reg), new Date(Date.UTC(2026, 11, 1, 10, 5, 0)));
    expect(s).toMatchObject({ para: 'ana@ejemplo.com', cuando: '2026-12-01T10:05:00' });
    expect(listarAlertasSimuladas()).toHaveLength(1);
    expect(fetchEspia).not.toHaveBeenCalled();
    expect(baliza).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});

describe('permiso del buzón interno', () => {
  const por = (rol: string) => USUARIOS_DEMO.find((u) => u.rol === rol)!;
  it('lo ven la Consejería y el administrador; el enlace de entidad y el público, no', () => {
    expect(puedeVerBuzon(por('ADMIN'))).toBe(true);
    expect(puedeVerBuzon(por('ENLACE_CDRI'))).toBe(true);
    expect(puedeVerBuzon(por('ENLACE_ENTIDAD'))).toBe(false);
    expect(puedeVerBuzon(null)).toBe(false);
  });
});
