// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { proveedorCompuesto, proveedorMatomo, proveedorPlausible } from './adaptadores';
import { crearAlmacenLocal, crearAlmacenMemoria, MAX_EVENTOS_LOCALES } from './almacen';
import { anonimizarBusqueda, anonimizarPregunta, dispositivoDe, MAX_BUSQUEDA, origenDe, rutaSinParametros } from './anonimizar';
import { CLAVE_CONSENTIMIENTO, CLAVE_EVENTOS, CLAVE_SESION, CLAVE_VISITANTE, guardarConsentimiento, leerConsentimiento, reiniciarConsentimiento } from './consentimiento';
import { almacenLocal, busqueda, clic, descarga, preguntaAsistente, registrar, usarProveedor, vista } from './rastreador';
import { RETENCION_MS, type EventoUso } from './tipos';

const claves = () => [...Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!), ...Array.from({ length: sessionStorage.length }, (_, i) => sessionStorage.key(i)!)];
const hayRastroDeMedicion = () => claves().some((k) => k.startsWith('globo2.uso'));

beforeEach(() => { localStorage.clear(); sessionStorage.clear(); usarProveedor(); });
afterEach(() => usarProveedor());

describe('consentimiento: sin «Solo medición» no se guarda nada', () => {
  it('sin decisión, registrar() no crea ids, eventos ni nada que identifique', () => {
    vista('/'); busqueda('movilidad', 3); descarga('reporte_excel', 'csv'); clic('nav', 1, 1); preguntaAsistente('hola', true);
    expect(leerConsentimiento()).toBeNull();
    expect(hayRastroDeMedicion()).toBe(false);
    expect(claves()).toEqual([]);
    expect(almacenLocal.consultar()).toEqual([]);
  });
  it('rechazando, tampoco se guarda nada (solo la decisión)', () => {
    guardarConsentimiento('rechazo');
    vista('/'); busqueda('educación', 5); registrar('accion', { nombre: 'aprobar' });
    expect(leerConsentimiento()).toBe('rechazo');
    expect(hayRastroDeMedicion()).toBe(false);
    expect(claves()).toEqual([CLAVE_CONSENTIMIENTO]);
    expect(almacenLocal.consultar()).toEqual([]);
  });
  it('rechazar borra lo que ya se hubiera guardado (ids y eventos)', () => {
    guardarConsentimiento('medicion');
    vista('/'); vista('/interacciones');
    expect(localStorage.getItem(CLAVE_VISITANTE)).toBeTruthy();
    expect(sessionStorage.getItem(CLAVE_SESION)).toBeTruthy();
    expect(almacenLocal.consultar()).toHaveLength(2);
    guardarConsentimiento('rechazo');
    expect(hayRastroDeMedicion()).toBe(false);
    expect(almacenLocal.consultar()).toEqual([]);
  });
  it('con «Solo medición» sí se guarda, con ids aleatorios y sin datos personales', () => {
    guardarConsentimiento('medicion');
    vista('/interacciones/2026-0001?q=correo@ejemplo.com');
    const [e] = almacenLocal.consultar();
    expect(e).toMatchObject({ tipo: 'vista', ruta: '/interacciones/:id', dispositivo: 'escritorio', origen: 'directo' });
    expect(e.sid).toMatch(/^s[a-z0-9]{16}$/);
    expect(e.vid).toMatch(/^v[a-z0-9]{16}$/);
    expect(JSON.stringify(e)).not.toMatch(/ejemplo\.com|2026-0001|"ip"|documento|correo/i);
  });
  it('el id de sesión se mantiene en la sesión y cambia al cerrarla; el de visitante persiste', () => {
    guardarConsentimiento('medicion');
    vista('/'); vista('/acerca');
    const [a, b] = almacenLocal.consultar();
    expect(a.sid).toBe(b.sid);
    sessionStorage.clear();
    vista('/');
    const c = almacenLocal.consultar()[2];
    expect(c.sid).not.toBe(a.sid);
    expect(c.vid).toBe(a.vid);
  });
  it('«Preferencias de medición» (reiniciar) vuelve a preguntar y borra lo guardado', () => {
    guardarConsentimiento('medicion'); vista('/');
    reiniciarConsentimiento();
    expect(leerConsentimiento()).toBeNull();
    expect(hayRastroDeMedicion()).toBe(false);
  });
  it('no deja pasar objetos ni textos largos en los datos del evento', () => {
    guardarConsentimiento('medicion');
    registrar('accion', { nombre: 'x'.repeat(500), objeto: { a: 1 } as never, n: 3, ok: true });
    const [e] = almacenLocal.consultar();
    expect(String(e.datos.nombre)).toHaveLength(120);
    expect(e.datos).not.toHaveProperty('objeto');
    expect(e.datos).toMatchObject({ n: 3, ok: true });
  });
  it('el cambio de decisión avisa a quien escuche (banner y pie de página)', () => {
    let avisos = 0;
    const f = () => { avisos++; };
    window.addEventListener('globo:consentimiento', f);
    guardarConsentimiento('medicion'); reiniciarConsentimiento();
    window.removeEventListener('globo:consentimiento', f);
    expect(avisos).toBe(2);
  });
});

describe('anonimización de lo que se escribe', () => {
  it.each([
    ['Movilidad en BOGOTÁ', 'movilidad en bogotá'],
    ['  muchos   espacios  ', 'muchos espacios'],
    ['escríbeme a ana.perez@correo.com por favor', 'escríbeme a por favor'],
    ['mi cédula 1020304050 becas', 'mi cédula becas'],
    ['llámame al 300 123 4567 y hablamos', 'llámame al y hablamos'],
    ['tel +57 (601) 555-1234 ya', 'tel ya'],
    ['becas 2025', 'becas 2025'],
    ['radicado 123456789012', 'radicado'],
  ])('«%s» → «%s»', (entra, sale) => expect(anonimizarBusqueda(entra)).toBe(sale));
  it('trunca a 60 caracteres las búsquedas y a 100 las preguntas', () => {
    expect(anonimizarBusqueda('a'.repeat(300))).toHaveLength(MAX_BUSQUEDA);
    expect(anonimizarPregunta('b '.repeat(200)).length).toBeLessThanOrEqual(100);
  });
  it('busqueda() guarda el texto anonimizado y no guarda búsquedas que quedan vacías', () => {
    guardarConsentimiento('medicion');
    busqueda('ana@correo.com', 0);
    busqueda('1020304050', 0);
    busqueda('Educación 2025 ana@correo.com', 12);
    const ev = almacenLocal.consultar();
    expect(ev).toHaveLength(1);
    expect(ev[0].datos).toMatchObject({ texto: 'educación 2025', resultados: 12, origen: 'interna' });
  });
  it('la pregunta al asistente también se anonimiza', () => {
    guardarConsentimiento('medicion');
    preguntaAsistente('Soy Ana, mi correo es ana@correo.com y mi cédula 1020304050: becas con Asia', true, 'Asia y Pacífico', 'Educación');
    const [e] = almacenLocal.consultar();
    expect(String(e.datos.pregunta)).not.toMatch(/@|1020304050/);
    expect(e.datos).toMatchObject({ entendio: true, region: 'Asia y Pacífico', tema: 'Educación' });
  });
  it('las rutas se guardan sin parámetros ni identificadores', () => {
    expect(rutaSinParametros('/interacciones/2026-0001?x=1#a')).toBe('/interacciones/:id');
    expect(rutaSinParametros('/pais/076')).toBe('/pais/:iso');
    expect(rutaSinParametros('/app/interacciones/2026-0001/editar')).toBe('/app/interacciones/:id/editar');
    expect(rutaSinParametros('/app/interacciones/nueva')).toBe('/app/interacciones/nueva');
    expect(rutaSinParametros('/oportunidades?tema=Clima')).toBe('/oportunidades');
    expect(rutaSinParametros('')).toBe('/');
  });
  it('dispositivo y origen simplificado', () => {
    expect(dispositivoDe(390)).toBe('celular');
    expect(dispositivoDe(1280)).toBe('escritorio');
    expect(origenDe('', 'globo.test')).toBe('directo');
    expect(origenDe('https://globo.test/#/acerca', 'globo.test')).toBe('interno');
    expect(origenDe('https://www.google.com/search?q=x', 'globo.test')).toBe('externo');
    expect(origenDe('no-es-url', 'globo.test')).toBe('directo');
  });
});

describe('almacén', () => {
  const ev = (t: number, extra: Partial<EventoUso> = {}): EventoUso => ({ t, sid: 's1', vid: 'v1', tipo: 'vista', ruta: '/', dispositivo: 'escritorio', origen: 'directo', datos: {}, ...extra });
  it('registrar, consultar y agregar', () => {
    const a = crearAlmacenMemoria();
    a.registrar(ev(1000)); a.registrar(ev(2000, { tipo: 'busqueda', datos: { texto: 'x' } })); a.registrar(ev(3000, { ruta: '/acerca' }));
    expect(a.consultar()).toHaveLength(3);
    expect(a.consultar({ tipo: 'vista' })).toHaveLength(2);
    expect(a.consultar({ desde: 1500, hasta: 2500 })).toHaveLength(1);
    expect([...a.agregar(undefined, (e) => e.ruta)]).toEqual([['/', 2], ['/acerca', 1]]);
    expect(a.agregar({ tipo: 'busqueda' }, (e) => (e.datos.texto ? String(e.datos.texto) : null)).get('x')).toBe(1);
    a.vaciar();
    expect(a.consultar()).toEqual([]);
  });
  it('el local conserva 12 meses: lo más viejo se descarta', () => {
    const ahora = Date.UTC(2026, 11, 1);
    const a = crearAlmacenLocal({ clave: 'prueba.uso', ahora: () => ahora });
    a.registrar(ev(ahora - RETENCION_MS - 1000));
    a.registrar(ev(ahora - 1000));
    expect(a.consultar().map((e) => e.t)).toEqual([ahora - 1000]);
  });
  it('el local tiene tope de eventos y se queda con los más recientes', () => {
    const a = crearAlmacenLocal({ clave: 'prueba.tope', max: 5, ahora: () => 1e12 });
    for (let i = 0; i < 8; i++) a.registrar(ev(1e12 - 100 + i));
    expect(a.consultar().map((e) => e.t)).toEqual([97, 96, 95, 94, 93].map((k) => 1e12 - k)); // quedan los 5 últimos de 8
    expect(MAX_EVENTOS_LOCALES).toBe(20_000);
  });
  it('si el almacenamiento está dañado no rompe', () => {
    localStorage.setItem(CLAVE_EVENTOS, '{no es json');
    expect(almacenLocal.consultar()).toEqual([]);
  });
});

describe('proveedores intercambiables (Matomo, Plausible)', () => {
  const e = (extra: Partial<EventoUso>): EventoUso => ({ t: 1, sid: 's', vid: 'v', tipo: 'vista', ruta: '/oportunidades', dispositivo: 'celular', origen: 'externo', datos: {}, ...extra });
  it('Matomo recibe vistas, búsquedas y eventos en su cola', () => {
    const cola: unknown[][] = [];
    const p = proveedorMatomo(cola);
    p.registrar(e({}));
    p.registrar(e({ tipo: 'busqueda', datos: { texto: 'becas', resultados: 4 } }));
    p.registrar(e({ tipo: 'descarga', datos: { recurso: 'datos_abiertos_aliados', formato: 'csv' } }));
    expect(cola).toEqual([['setCustomUrl', '/oportunidades'], ['trackPageView'], ['trackSiteSearch', 'becas', false, 4], ['trackEvent', 'descarga', 'datos_abiertos_aliados', '/oportunidades']]);
  });
  it('Plausible recibe la vista y los eventos con sus propiedades', () => {
    const llamadas: unknown[][] = [];
    const p = proveedorPlausible((n, o) => { llamadas.push([n, o]); });
    p.registrar(e({}));
    p.registrar(e({ tipo: 'filtro', datos: { faceta: 'anio' } }));
    expect(llamadas[0]).toEqual(['pageview', { u: '/oportunidades' }]);
    expect(llamadas[1]).toEqual(['filtro', { props: { ruta: '/oportunidades', dispositivo: 'celular', faceta: 'anio' } }]);
    expect(() => proveedorPlausible(undefined).registrar(e({}))).not.toThrow();
  });
  it('un proveedor puede reemplazar al almacén local, y aun así respeta el consentimiento', () => {
    const recibidos: EventoUso[] = [];
    usarProveedor(proveedorCompuesto({ registrar: () => { throw new Error('falla'); } }, { registrar: (x) => recibidos.push(x) }));
    vista('/');
    expect(recibidos).toHaveLength(0); // sin consentimiento no llega nada
    guardarConsentimiento('medicion');
    vista('/');
    expect(recibidos).toHaveLength(1); // el que falla no tumba al otro
    expect(almacenLocal.consultar()).toHaveLength(0); // y ya no se guarda en el local
  });
});
