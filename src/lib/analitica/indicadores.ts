// Los cinco indicadores de éxito de la ficha del reto, cada uno con línea base, meta y valor actual.
// Regla: si un indicador no se puede medir todavía, se dice «Sin medición» y qué falta; nunca se inventa un número.
// Las metas son PROPUESTAS (la ficha no las fija): hay que validarlas con la Consejería.

import { num } from '../format';

/** Línea base del sistema antes de GLOBO 2.0 (GLOBO 1.0) y uso externo. */
export const LINEA_BASE = { relacionamientos: 3631, aliados: 1083, instrumentos: 133, entidades: 61, usoExterno: 0 } as const;

export interface EntradaIndicadores {
  /** Cifras e índices que el portal publica hoy. */
  indicadoresPublicados: number;
  /** Consultas en el periodo medido y cuántos días abarca. */
  consultas: number;
  diasMedidos: number;
  /** ¿Hay alguna medición (eventos) en la fuente elegida? Si no, el indicador 2 y el 5 no tienen de dónde salir. */
  hayMediciones: boolean;
  /** Conjuntos de datos abiertos publicados y conjuntos no reservados en total. */
  apertura: { abiertos: number; noReservados: number } | null;
  /** Personas y organizaciones que se registraron (opcional) y visitantes que volvieron. */
  registrados: number;
  recurrentes: number;
  /** Indicador indirecto del 4: reportes generados o descargados. */
  reportes: number;
  fuente: 'demo' | 'real';
}

export type EstadoIndicador = 'medido' | 'sin medición';
export interface Indicador {
  id: 1 | 2 | 3 | 4 | 5;
  titulo: string;
  definicion: string;
  lineaBase: string;
  meta: string;
  valor: string;
  estado: EstadoIndicador;
  /** Si es «sin medición»: qué falta para poder medirlo. */
  faltante?: string;
  /** Dato complementario (indirecto) que no reemplaza al indicador. */
  nota?: string;
}

const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 1000) / 10} %`.replace('.', ',') : '—');

export function calcularIndicadores(e: EntradaIndicadores): Indicador[] {
  const sufijo = e.fuente === 'demo' ? ' (datos de demostración)' : '';
  const sinUso = !e.hayMediciones;
  const i1: Indicador = {
    id: 1, titulo: 'Indicadores de internacionalización publicados',
    definicion: 'Cifras e índices internacionales que el portal publica: los índices de Bogotá más las cifras principales del resumen.',
    lineaBase: `0 publicados (4 cifras internas: ${num(LINEA_BASE.relacionamientos)} relacionamientos, ${num(LINEA_BASE.aliados)} aliados, ${num(LINEA_BASE.instrumentos)} instrumentos, ${num(LINEA_BASE.entidades)} entidades)`,
    meta: '≥ 25 publicados (propuesta)', valor: num(e.indicadoresPublicados), estado: 'medido',
  };
  const i2: Indicador = sinUso
    ? { id: 2, titulo: 'Consultas ciudadanas por año', definicion: 'Búsquedas, preguntas al asistente y filtros aplicados por las personas que visitan el portal.', lineaBase: 'Uso externo cero', meta: '≥ 10.000 al año (propuesta)', valor: 'Sin medición', estado: 'sin medición', faltante: 'Aún no hay visitas con consentimiento de medición en este navegador. Con datos reales faltan visitas de varias personas durante al menos un año, guardadas en un almacén común.' }
    : { id: 2, titulo: 'Consultas ciudadanas por año', definicion: 'Búsquedas, preguntas al asistente y filtros aplicados por las personas que visitan el portal.', lineaBase: 'Uso externo cero', meta: '≥ 10.000 al año (propuesta)', valor: `${num(e.consultas)} en ${num(e.diasMedidos)} días${sufijo}`, estado: 'medido', nota: e.diasMedidos < 365 ? `La ventana medida es de ${num(e.diasMedidos)} días: no se proyecta a un año.` : undefined };
  const i3: Indicador = e.apertura && e.apertura.noReservados > 0
    ? { id: 3, titulo: 'Porcentaje de datos no reservados en formatos abiertos', definicion: 'Conjuntos de datos no reservados que se pueden descargar en CSV y JSON, sobre el total de conjuntos no reservados.', lineaBase: '0 % (sin datos abiertos)', meta: '100 % (propuesta)', valor: `${pct(e.apertura.abiertos, e.apertura.noReservados)} (${num(e.apertura.abiertos)} de ${num(e.apertura.noReservados)} conjuntos)`, estado: 'medido' }
    : { id: 3, titulo: 'Porcentaje de datos no reservados en formatos abiertos', definicion: 'Conjuntos de datos no reservados que se pueden descargar en CSV y JSON.', lineaBase: '0 % (sin datos abiertos)', meta: '100 % (propuesta)', valor: 'Sin medición', estado: 'sin medición', faltante: 'Falta el catálogo de datos abiertos con la clasificación de cada conjunto.' };
  const i4: Indicador = {
    id: 4, titulo: 'Porcentaje de uso de la información para decisiones', definicion: 'Parte de las decisiones o documentos institucionales (informes, políticas, convenios) que se apoyan en datos de GLOBO.',
    lineaBase: 'Sin medición', meta: 'Por definir con la Consejería', valor: 'Sin medición', estado: 'sin medición',
    faltante: 'Lo que se mide aquí es el uso del portal, no lo que se decide con él. Falta un registro de decisiones o documentos que citen GLOBO (por ejemplo, que la Consejería marque cada informe o decisión que use un reporte) o una encuesta periódica a quienes deciden.',
    nota: e.hayMediciones ? `Dato indirecto, que no es el indicador: ${num(e.reportes)} reportes generados o descargados${sufijo}.` : undefined,
  };
  const i5: Indicador = sinUso && e.registrados === 0
    ? { id: 5, titulo: 'Usuarios registrados y recurrentes', definicion: 'Personas y organizaciones que se registraron (es opcional) y visitantes que volvieron en otro día.', lineaBase: 'Uso externo cero', meta: '≥ 200 registrados y ≥ 30 % recurrentes (propuesta)', valor: 'Sin medición', estado: 'sin medición', faltante: 'Aún no hay registros ni visitas con consentimiento. Los recurrentes solo se cuentan cuando la persona acepta la medición y vuelve en otro día.' }
    : { id: 5, titulo: 'Usuarios registrados y recurrentes', definicion: 'Personas y organizaciones que se registraron (es opcional) y visitantes que volvieron en otro día.', lineaBase: 'Uso externo cero', meta: '≥ 200 registrados y ≥ 30 % recurrentes (propuesta)', valor: `${num(e.registrados)} registrados · ${num(e.recurrentes)} recurrentes${sufijo}`, estado: 'medido' };
  return [i1, i2, i3, i4, i5];
}
