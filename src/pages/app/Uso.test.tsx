// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { preguntaAsistente, vista } from '../../lib/analitica/rastreador';
import { guardarConsentimiento } from '../../lib/analitica/consentimiento';
import { controlesSinNombre, idsRepetidos, referenciasRotas } from '../../pruebas/nombres';
import { renderizarRuta } from '../../pruebas/renderizar';

afterEach(() => cleanup());
const abrir = async (opciones: Parameters<typeof renderizarRuta>[2] = { consentimiento: 'rechazo' }) => {
  renderizarRuta('/app/uso', 'admin', opciones);
  await screen.findByRole('heading', { level: 1, name: 'Uso de la plataforma' }, { timeout: 5000 });
};
const bloque = (id: string) => document.querySelector(`section[aria-labelledby="${id}"]`) as HTMLElement;

describe('«Uso de la plataforma» con datos de demostración', () => {
  it('muestra el aviso de vista interna y de qué se mide, y marca los datos como demostración', async () => {
    await abrir();
    const avisos = screen.getAllByRole('note').map((n) => n.textContent ?? '');
    expect(avisos.some((t) => /Vista interna para la Administración/.test(t) && /sin enviar datos a terceros/.test(t) && /No se guarda IP, documento/.test(t))).toBe(true);
    expect(avisos.some((t) => /Datos de demostración:/.test(t))).toBe(true);
    expect((screen.getByLabelText('Datos de demostración') as HTMLInputElement).checked).toBe(true);
  });
  it('la vista no sale vacía: KPIs, páginas más vistas, búsquedas sin resultado, embudo, asistente y dispositivo', async () => {
    await abrir();
    expect(document.querySelectorAll('.kpi').length).toBeGreaterThanOrEqual(5);
    const texto = document.body.textContent ?? '';
    for (const t of [/Visitas \(páginas vistas\)/, /Sesiones/, /Visitantes recurrentes/, /Consultas/, /Páginas más vistas/, /Búsquedas sin resultado/, /blockchain/, /Embudo/, /Regiones más pedidas/, /Asia y Pacífico/, /Sesiones por dispositivo/, /Sesiones por origen/, /Filtros más usados/]) expect(texto).toMatch(t);
    expect(within(bloque('uso-embudo')).getByRole('table')).toBeTruthy();
  });
  it('el mapa de calor trae su tabla equivalente y una descripción para lector de pantalla', async () => {
    await abrir();
    const b = bloque('uso-calor');
    const mapa = within(b).getByRole('img');
    expect(mapa.getAttribute('aria-label')).toMatch(/Mapa de calor de clics en \/: [\d.]+ clics\. Zonas con más clics: fila \d+, columna \d+/);
    expect(mapa.querySelectorAll('.heat')).toHaveLength(100);
    const resumen = within(b).getByText('Ver el mapa de calor como tabla');
    expect(resumen.closest('details')!.querySelectorAll('tbody tr')).toHaveLength(10);
    expect(within(b).getByLabelText('Pantalla')).toBeTruthy();
  });
  it('cambiar de pantalla recalcula el mapa', async () => {
    await abrir();
    const sel = screen.getByLabelText('Pantalla') as HTMLSelectElement;
    const antes = within(bloque('uso-calor')).getByRole('img').getAttribute('aria-label');
    const otra = Array.from(sel.options).map((o) => o.value).find((v) => v !== sel.value)!;
    fireEvent.change(sel, { target: { value: otra } });
    await waitFor(() => expect(within(bloque('uso-calor')).getByRole('img').getAttribute('aria-label')).not.toBe(antes));
    expect(within(bloque('uso-calor')).getByRole('img').getAttribute('aria-label')).toContain(otra);
  });
  it('el filtro de fechas recalcula y valida el rango', async () => {
    await abrir();
    const kpi = () => screen.getByText(/visitas ·/).textContent!;
    const antes = kpi();
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-11-20' } });
    await waitFor(() => expect(kpi()).not.toBe(antes));
    fireEvent.change(screen.getByLabelText('Desde'), { target: { value: '2026-12-31' } });
    const error = await screen.findByRole('alert');
    expect(error.textContent).toMatch(/fecha inicial no puede ser posterior/);
    expect(screen.getByLabelText('Hasta').getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByLabelText('Hasta').getAttribute('aria-describedby')).toBe('uso-rango-err');
  });
});

describe('indicadores de éxito en pantalla', () => {
  it('muestra los cinco con línea base y meta, y la línea base del sistema', async () => {
    await abrir();
    const b = bloque('uso-indicadores');
    const filas = within(b).getAllByRole('row').slice(1);
    expect(filas).toHaveLength(5);
    expect(b.textContent).toMatch(/3\.631 relacionamientos, 1\.083 aliados, 133 instrumentos, 61 entidades y uso externo cero/);
    for (const f of filas) expect(f.querySelectorAll('td, th')).toHaveLength(4);
    expect(b.textContent).toMatch(/Las metas son propuestas/);
  });
  it('«uso para decisiones» sale como «Sin medición» y explica qué falta, sin inventar un número', async () => {
    await abrir();
    const fila = within(bloque('uso-indicadores')).getByText(/4\. Porcentaje de uso de la información para decisiones/).closest('tr')!;
    expect(fila.textContent).toMatch(/Sin medición/);
    expect(fila.textContent).toMatch(/Qué falta:/);
    expect(fila.textContent).not.toMatch(/\d+(,\d+)? ?%.*Medido/);
    expect(fila.querySelector('.chip-ok')).toBeNull();
  });
  it('el 3 sale del catálogo de datos abiertos: 6 de 6 conjuntos no reservados, 100 %', async () => {
    await abrir();
    const fila = within(bloque('uso-indicadores')).getByText(/3\. Porcentaje de datos no reservados/).closest('tr')!;
    expect(fila.textContent).toMatch(/Medido/);
    expect(fila.textContent).toMatch(/100 % \(6 de 6 conjuntos\)/);
  });
});

describe('medición real de este navegador', () => {
  it('sin visitas con consentimiento, la fuente real sale vacía, lo dice y los indicadores 2 y 5 quedan «Sin medición»', async () => {
    await abrir();
    fireEvent.click(screen.getByLabelText('Medición real de este navegador'));
    expect(await screen.findByText(/Todavía no hay mediciones reales en este navegador/)).toBeTruthy();
    const b = bloque('uso-indicadores');
    for (const re of [/2\. Consultas ciudadanas por año/, /5\. Usuarios registrados y recurrentes/]) expect(within(b).getByText(re).closest('tr')!.textContent).toMatch(/Sin medición/);
    expect(screen.queryByText(/Datos de demostración:/)).toBeNull();
  });
  it('con consentimiento, lo que se mide en este navegador aparece en la fuente real', async () => {
    renderizarRuta('/app/uso', 'admin', { consentimiento: 'medicion' });
    await screen.findByRole('heading', { level: 1, name: 'Uso de la plataforma' }, { timeout: 5000 });
    guardarConsentimiento('medicion');
    vista('/oportunidades'); preguntaAsistente('becas con asia', true, 'Asia y Pacífico', 'Educación');
    fireEvent.click(screen.getByLabelText('Medición real de este navegador'));
    await waitFor(() => expect(screen.queryByText(/Todavía no hay mediciones reales/)).toBeNull());
    expect(bloque('uso-asistente').textContent).toMatch(/Asia y Pacífico/);
    expect(bloque('uso-contenido').textContent).toMatch(/\/oportunidades/);
  });
});

describe('«Uso de la plataforma»: copiar y accesibilidad', () => {
  it('trae «Copiar resumen» y un «Copiar CSV de esta tabla» por tabla', async () => {
    await abrir();
    expect(screen.getByRole('button', { name: /Copiar resumen/ })).toBeTruthy();
    const botones = screen.getAllByRole('button', { name: /Copiar CSV de esta tabla/ });
    expect(botones.length).toBeGreaterThanOrEqual(10);
    fireEvent.click(botones[0]);
    expect(await screen.findByText(/CSV copiado/)).toBeTruthy();
  });
  it('cada bloque dice su fuente, el periodo y la fecha de corte', async () => {
    await abrir();
    const pies = Array.from(document.querySelectorAll('section.tendencia-bloque')).map((b) => (b.lastElementChild as HTMLElement).textContent ?? '');
    expect(pies.length).toBe(7);
    for (const p of pies) expect(p).toMatch(/medición propia de GLOBO, sin datos personales.*Periodo:.*Fecha de corte:/);
  });
  it('ningún control sin nombre, referencias rotas ni ids repetidos', async () => {
    await abrir();
    document.querySelectorAll('details').forEach((d) => d.setAttribute('open', ''));
    expect(controlesSinNombre()).toEqual([]);
    expect(referenciasRotas()).toEqual([]);
    expect(idsRepetidos()).toEqual([]);
  });
});
