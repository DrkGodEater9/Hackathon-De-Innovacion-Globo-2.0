// Puntaje final que ve la Consejería en la bandeja del Vigía (plan §4.2). Las fórmulas viven SOLO aquí
// y la bandeja muestra el desglose de cada hallazgo: nada de cajas negras.
//
//   prioridad = relevancia_IA                          (0–100)
//             + 10 × log2(1 + intereses)               (filtro ciudadano, máx. +40)
//             + 15 si la organización NO es aliada y tiene ≥ 3 intereses   (oportunidad de nuevo aliado)
//             + 10 si cierra en ≤ 30 días              (urgencia)

export const MAX_INTERES = 40;
export const BONO_NUEVO_ALIADO = 15;
export const MIN_INTERESES_NUEVO_ALIADO = 3;
export const BONO_URGENCIA = 10;
export const DIAS_URGENCIA = 30;

export interface Parte { etiqueta: string; puntos: number }
export interface Prioridad { total: number; partes: Parte[] }

const dias = (desde: string, hasta: string) => Math.round((new Date(hasta).getTime() - new Date(desde).getTime()) / 864e5);

export function calcularPrioridad(h: { relevancia: number; esAliado: boolean; cierre: string | null }, intereses: number, hoy: string): Prioridad {
  const partes: Parte[] = [{ etiqueta: 'Relevancia para el plan', puntos: h.relevancia }];
  if (intereses > 0) partes.push({ etiqueta: `Interés ciudadano (${intereses})`, puntos: Math.min(MAX_INTERES, Math.round(10 * Math.log2(1 + intereses))) });
  if (!h.esAliado && intereses >= MIN_INTERESES_NUEVO_ALIADO) partes.push({ etiqueta: 'Posible nuevo aliado', puntos: BONO_NUEVO_ALIADO });
  if (h.cierre) {
    const d = dias(hoy, h.cierre);
    if (d >= 0 && d <= DIAS_URGENCIA) partes.push({ etiqueta: `Cierra en ${d} días`, puntos: BONO_URGENCIA });
  }
  return { total: partes.reduce((s, p) => s + p.puntos, 0), partes };
}

export const FORMULA_PRIORIDAD = [
  'Relevancia para el Plan de Desarrollo (0 a 100, del modelo o por palabras)',
  `+ 10 × log2(1 + intereses ciudadanos), hasta ${MAX_INTERES}`,
  `+ ${BONO_NUEVO_ALIADO} si la organización no es aliada y tiene ${MIN_INTERESES_NUEVO_ALIADO} o más intereses`,
  `+ ${BONO_URGENCIA} si cierra en ${DIAS_URGENCIA} días o menos`,
];
