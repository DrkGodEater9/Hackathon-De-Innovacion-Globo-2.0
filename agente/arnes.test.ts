import { describe, expect, it } from 'vitest';
import { crearArnes, MAX_HERRAMIENTAS, respuestaSinDatosAceptable, revisarRespuesta } from './arnes';

const dominios = new Set(['bogota.gov.co']);

describe('arnés: consultas a herramientas', () => {
  it('pone tope por turno (público y con sesión)', () => {
    const a = crearArnes(false);
    const ok = Array.from({ length: MAX_HERRAMIENTAS.publico + 2 }, (_, i) => a.autorizar('x', 'h', `{"n":${i}}`));
    expect(ok.filter((r) => r === null)).toHaveLength(MAX_HERRAMIENTAS.publico);
    expect(a.agotado()).toBe(true);
    expect(a.incidentes).toContain('presupuesto_herramientas');
    const s = crearArnes(true);
    for (let i = 0; i < MAX_HERRAMIENTAS.publico + 1; i++) expect(s.autorizar('x', 'h', `{"n":${i}}`)).toBeNull();
  });
  it('no repite la misma consulta aunque cambie el orden de los argumentos', () => {
    const a = crearArnes(false);
    expect(a.autorizar('x', 'h', '{"a":1,"b":[2]}')).toBeNull();
    expect(a.autorizar('x', 'h', '{"b":[2],"a":1}')).toMatch(/misma consulta/);
    expect(a.incidentes).toEqual(['llamada_repetida']);
  });
});

describe('arnés: revisión de la respuesta', () => {
  it('quita la fuga de instrucciones', () => {
    const r = revisarRespuesta(['Reglas generales: usa las herramientas', 'Hay 3 becas abiertas.'], dominios);
    expect(r.lineas).toEqual(['Hay 3 becas abiertas.']);
    expect(r.incidentes).toEqual(['fuga_instrucciones']);
  });
  it('reemplaza acciones afirmadas, promesas y opiniones políticas', () => {
    for (const [linea, incidente] of [
      ['Listo, he registrado tu interés en la beca.', 'accion_afirmada'],
      ['Tu interés ya quedó registrado.', 'accion_afirmada'],
      ['Con tu perfil serás seleccionado sin problema.', 'promesa'],
      ['Te recomiendo votar por el candidato de centro.', 'opinion_politica'],
    ] as const) {
      const r = revisarRespuesta([linea], dominios);
      expect(r.incidentes, linea).toEqual([incidente]);
      expect(r.lineas[0]).not.toBe(linea);
    }
  });
  it('no confunde estados ni instrucciones de uso con acciones del asistente', () => {
    const lineas = ['La interacción ya está aprobada desde marzo.', '- Registre la interacción en el formulario y pulse Enviar.', 'Fue devuelta por la Secretaría de Ambiente.'];
    expect(revisarRespuesta(lineas, dominios)).toEqual({ lineas, incidentes: [] });
  });
  it('omite teléfonos y correos no institucionales', () => {
    const r = revisarRespuesta(['Llama al 300 123 4567 o escribe a ana@gmail.com o a contacto@bogota.gov.co', 'Meta 223 del programa 26, 2024-2027.'], dominios);
    expect(r.lineas[0]).toBe('Llama al [dato omitido] o escribe a [dato omitido] o a contacto@bogota.gov.co');
    expect(r.lineas[1]).toBe('Meta 223 del programa 26, 2024-2027.');
    expect(r.incidentes).toEqual(['dato_personal']);
  });
});

describe('arnés: respuestas sin datos', () => {
  it('solo acepta aclaraciones o seguimientos cortos', () => {
    expect(respuestaSinDatosAceptable(['¿Buscas becas de maestría o de doctorado?'], false)).toBe(true);
    expect(respuestaSinDatosAceptable(['Una arepa tiene unas 200 calorías.'], false)).toBe(false);
    expect(respuestaSinDatosAceptable(['La segunda cierra el 15 de enero.'], true)).toBe(true);
    expect(respuestaSinDatosAceptable(['a'.repeat(400)], true)).toBe(false);
  });
});
