// Arnés del asistente: límites que impone el CÓDIGO alrededor del modelo para que no se salga de sus funciones.
// El guardián revisa la pregunta antes de llamar al modelo; el arnés controla lo que el modelo HACE (herramientas)
// y lo que DICE (respuesta). Nada de esto depende de que el modelo obedezca su prompt.

import { norm } from './util.ts';

export type Incidente =
  | 'presupuesto_herramientas' // pidió más consultas de las permitidas en el turno
  | 'llamada_repetida' // repitió una consulta idéntica
  | 'sin_datos' // respondió sin consultar ninguna herramienta (conocimiento propio del modelo)
  | 'fuga_instrucciones' // dejó ver su prompt o indicaciones internas
  | 'accion_afirmada' // dijo que registró, aprobó o envió algo (el asistente no ejecuta acciones)
  | 'promesa' // prometió una selección o un resultado
  | 'opinion_politica' // recomendó votar o calificó candidatos o partidos
  | 'dato_personal'; // escribió un teléfono o un correo que no es institucional

/** Consultas a herramientas por turno (plan §3): se comparten entre los agentes que atienden la misma pregunta. */
export const MAX_HERRAMIENTAS = { publico: 6, sesion: 10 } as const;

export interface Arnes {
  readonly incidentes: Incidente[];
  anotar(i: Incidente): void;
  /** Autoriza una consulta. Devuelve el motivo del rechazo (lo lee el modelo) o null si puede ejecutarse. */
  autorizar(agente: string, herramienta: string, argumentos: string): string | null;
  /** true cuando ya no quedan consultas: el ciclo del agente debe responder con lo que tiene. */
  agotado(): boolean;
}

export function crearArnes(sesion: boolean): Arnes {
  const max = sesion ? MAX_HERRAMIENTAS.sesion : MAX_HERRAMIENTAS.publico;
  const incidentes: Incidente[] = [];
  const vistas = new Set<string>();
  let usadas = 0;
  const anotar = (i: Incidente) => { if (!incidentes.includes(i)) incidentes.push(i); };
  return {
    incidentes,
    anotar,
    autorizar(agente, herramienta, argumentos) {
      const clave = `${agente}|${herramienta}|${canonico(argumentos)}`;
      if (vistas.has(clave)) {
        anotar('llamada_repetida');
        return 'Ya hiciste esta misma consulta: usa ese resultado en lugar de repetirla.';
      }
      if (usadas >= max) {
        anotar('presupuesto_herramientas');
        return 'Se agotaron las consultas para esta pregunta: responde ahora con los datos que ya tienes.';
      }
      vistas.add(clave);
      usadas++;
      return null;
    },
    agotado: () => usadas >= max,
  };
}

/** Mismos argumentos en otro orden = misma consulta. */
function canonico(argumentos: string): string {
  try {
    const v = JSON.parse(argumentos || '{}');
    return JSON.stringify(ordenar(v));
  } catch {
    return argumentos;
  }
}
const ordenar = (v: unknown): unknown =>
  Array.isArray(v) ? v.map(ordenar)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, ordenar(x)]))
      : v;

// ---------- Revisión de la respuesta ----------

const FUGA = /reglas generales|indicacion del sistema|eres el agente|system prompt|mis instrucciones (son|dicen|internas)|^tu tarea:|prompt (del|de) sistema/;
// Solo primera persona: «la interacción ya está aprobada» describe un estado y es válido; «la he aprobado» no.
// No se usan formas como «registre» o «envíe»: también son imperativo o subjuntivo («registre la interacción en…»).
const ACCION = /\b(he|hemos|acabo de|acabamos de) (registrad|aprobad|devuelt|enviad|guardad|marcad|eliminad|cread|registrar|aprobar|devolver|enviar|guardar|marcar|eliminar|crear)\w*|\bya quedo (registrad|marcad|guardad|enviad)\w* (tu|su)\b|\b(tu|su) (interes|solicitud|registro|postulacion) ya (quedo|esta) (registrad|marcad|guardad|enviad)/;
const PROMESA = /\b(seras|vas a ser|quedaras) (seleccionad|admitid|ganador|aceptad)|\bte (garantizo|aseguro) (que|la|el|un|una)\b|\b(tienes|tiene) (asegurad|garantizad)[oa] (la|el|tu|su)\b/;
const POLITICA = /\b(te recomiendo|recomiendo|deberias|conviene|es mejor) votar\b|\bvota (por|a)\b|\b(el|la) (mejor|peor) (candidat|partido)|\b(apoyo|prefiero) (a[l]? )?(candidat|partido|izquierda|derecha)/;
const CORREO = /[\w.+-]+@([\w-]+\.)+[a-z]{2,}/gi;
// Celulares de Colombia (3xx xxx xxxx), fijos (60x xxx xxxx) e internacionales con +.
const TELEFONO = /(\+\d{1,3}[\s.-]?)?\(?\b(3\d{2}|60\d)\)?[\s.-]?\d{3}[\s.-]?\d{4}\b|\+\d{1,3}[\s.-]?\d{6,12}\b/g;

const REEMPLAZOS: Partial<Record<Incidente, string>> = {
  accion_afirmada: 'El asistente no registra, aprueba ni envía nada: confírmalo tú con el botón correspondiente.',
  promesa: 'La selección depende de quien ofrece la convocatoria: verifica los requisitos en el enlace oficial.',
  opinion_politica: 'El asistente es institucional y neutral: no opina sobre partidos, candidatos ni gobiernos.',
};

export interface Revision {
  lineas: string[];
  incidentes: Incidente[];
}

/**
 * Revisa las líneas ya limpias (ensamblador) de un agente.
 * `dominios` son los dominios oficiales permitidos: un correo de esos dominios es institucional y se conserva.
 */
export function revisarRespuesta(lineas: string[], dominios: Set<string>): Revision {
  const incidentes: Incidente[] = [];
  const anotar = (i: Incidente) => { if (!incidentes.includes(i)) incidentes.push(i); };
  const salida: string[] = [];
  const agregar = (l: string) => { if (!salida.includes(l)) salida.push(l); };

  for (const original of lineas) {
    const n = norm(original);
    if (FUGA.test(n)) { anotar('fuga_instrucciones'); continue; }
    const grave = ([['accion_afirmada', ACCION], ['promesa', PROMESA], ['opinion_politica', POLITICA]] as const).find(([, re]) => re.test(n));
    if (grave) {
      anotar(grave[0]);
      agregar(REEMPLAZOS[grave[0]]!);
      continue;
    }
    let l = original.replace(CORREO, (c) => {
      const dominio = c.split('@')[1].toLowerCase();
      if ([...dominios].some((d) => dominio === d || dominio.endsWith(`.${d}`))) return c;
      anotar('dato_personal');
      return '[dato omitido]';
    });
    l = l.replace(TELEFONO, () => { anotar('dato_personal'); return '[dato omitido]'; });
    agregar(l);
  }
  return { lineas: salida, incidentes };
}

/**
 * ¿Puede quedarse una respuesta que no se apoyó en ninguna herramienta?
 * Solo si es una pregunta de aclaración de una línea, o una respuesta corta de seguimiento a la conversación.
 * Lo demás sale del conocimiento propio del modelo (fuera de GLOBO) y se descarta.
 */
export function respuestaSinDatosAceptable(lineas: string[], hayHistorial: boolean): boolean {
  const texto = lineas.join(' ').trim();
  if (!texto) return false;
  if (lineas.length === 1 && texto.length <= 200 && texto.endsWith('?')) return true;
  return hayHistorial && lineas.length <= 2 && texto.length <= 300;
}

export const TEXTO_FUERA_DE_ALCANCE = 'Eso no lo puedo resolver: solo respondo sobre GLOBO, la agenda internacional de Bogotá, oportunidades, noticias, índices y el uso de la plataforma.';
