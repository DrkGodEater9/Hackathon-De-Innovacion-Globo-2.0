// Enrutador (orquestador): decide qué agente(s) atienden la pregunta.
// 1) Palabras clave: si son claras, no se gasta una llamada al modelo.
// 2) Si no, el modelo clasifica con una respuesta JSON corta.

import type { ContextoPagina, MensajeHistorial } from '../src/lib/chatTipos.ts';
import { AGENTES, type IdAgente } from './agentes/definiciones.ts';
import { extraerJSON, type ClienteLLM } from './llm.ts';
import { norm } from './util.ts';

export interface Ruta {
  agentes: IdAgente[];
  fueraDeAlcance: boolean;
  via: 'palabras' | 'modelo' | 'defecto';
  proveedor?: string;
}

const CLAVES: [IdAgente, RegExp][] = [
  ['analista', /no aliad|nuevos aliados|bandeja del vigia|\bconviene|deberiamos|riesgo (politico|reputacional|geopolitico)|geopolit|candidat|neutralidad|eleccion|partido politico|reputaci|con quien (conversar|hablar|reunir|relacionar|no)|semaforo|debida diligencia|beneficia a bogota|(que|como) (gana|beneficia) bogota|pertinen|buen momento|recomiendas (reunir|firmar|aliar)|vale la pena|conflicto de interes|oportunidades de interaccion/],
  ['oportunidades', /hallazgo|\bvigia\b|plan (distrital )?de desarrollo|programa \d|\bmeta \d|me interesa|\bbecas?\b|convocatori|oportunidad|subvenci|financiaci|fondos?\b|postular|aplicar a|\bgrants?\b|premios?\b|cursos?\b|pregrado|maestri|doctorad|posdoc|posgrado|universitari|estudiar (en|afuera|en el exterior)|diplomado/],
  ['actualidad', /noticia|actualidad|novedad|\bradar\b|que (esta )?pasa(ndo)?|\bhoy\b|esta semana|titular|prensa|que se dice/],
  ['indices', /indice|ranking|\bposicion|clasificacion|escalafon|kearney|iese|icca|tomtom|iqair|euromonitor|startupblink|qs best|liveability|prosperity/],
  ['guia', /como (registro|creo|uso|funciona|descargo|cambio|apruebo|envio|devuelvo|inicio|ingreso|filtro)|donde (esta|encuentro|veo|queda)|llevame|abre(me)? (la|el)|\bmanual\b|tipolog|que es una interacc|que tipo de interacc|iniciar sesion|contrasena|reporte|accesibilidad/],
  ['interacciones', /interacci|cuant[ao]s|cooperaci|\baliados?\b|historial|en que estado|estado (de|actual)|devuelt|aprobad|revision|duplicad|como vamos con|relacion (con|actual)|trabaja bogota|que hace bogota/],
];

/** Preguntas sobre "esta" interacción cuando la persona tiene una abierta. */
const SOBRE_ESTA = /\b(esta|este|aqui|actual)\b|estado|historial|falta|devolvi|quien la|duplicad/;

export async function enrutar(pregunta: string, historial: MensajeHistorial[], contexto: ContextoPagina, llm: ClienteLLM): Promise<Ruta> {
  const q = norm(pregunta);
  let agentes = CLAVES.filter(([, re]) => re.test(q)).map(([id]) => id);

  // El analista tiene prioridad cuando la pregunta es de pertinencia o riesgo: no se mezcla con interacciones.
  if (agentes.includes('analista')) agentes = agentes.filter((a) => a !== 'interacciones' && a !== 'guia');
  // "Reportes" y "tipología" son de la guía salvo que haya otro tema más específico.
  if (agentes.length > 1 && agentes.includes('guia')) agentes = agentes.filter((a) => a !== 'guia');
  if (contexto.entidad?.tipo === 'interaccion' && SOBRE_ESTA.test(q) && !agentes.length) agentes = ['interacciones'];

  if (agentes.length >= 1 && agentes.length <= 2) return { agentes, fueraDeAlcance: false, via: 'palabras' };

  if (!llm.disponible) return { agentes: agentes.slice(0, 2).length ? agentes.slice(0, 2) : ['interacciones'], fueraDeAlcance: false, via: 'defecto' };

  const lista = Object.values(AGENTES).map((a) => `- ${a.id}: ${a.tarea}`).join('\n');
  const previo = historial.slice(-2).map((m) => `${m.rol}: ${m.texto.slice(0, 200)}`).join('\n');
  try {
    const r = await llm.completar({
      temperatura: 0,
      maxTokens: 120,
      mensajes: [
        {
          role: 'system',
          content:
            'Clasificas preguntas para el asistente de GLOBO 2.0, el sistema de relaciones internacionales de Bogotá. Agentes:\n' + lista +
            '\nResponde SOLO con JSON, sin texto adicional: {"agentes": ["id"], "fuera_de_alcance": false}. Usa 1 agente (2 solo si la pregunta pide dos cosas distintas). ' +
            'fuera_de_alcance = true únicamente si la pregunta no tiene relación con Bogotá, relaciones internacionales, cooperación, oportunidades, noticias, índices o el uso de la plataforma.',
        },
        { role: 'user', content: `${previo ? `Conversación previa:\n${previo}\n\n` : ''}Página actual: ${contexto.ruta}\nPregunta: ${pregunta}` },
      ],
    });
    const json = extraerJSON<{ agentes?: string[]; fuera_de_alcance?: boolean }>(r.mensaje.content);
    const ids = (json?.agentes ?? []).filter((a): a is IdAgente => a in AGENTES).slice(0, 2);
    if (json?.fuera_de_alcance && !ids.length) return { agentes: [], fueraDeAlcance: true, via: 'modelo', proveedor: r.proveedor };
    if (ids.length) return { agentes: ids, fueraDeAlcance: false, via: 'modelo', proveedor: r.proveedor };
  } catch {
    // Si el enrutador falla se sigue con el agente por defecto; el agente intentará con los proveedores disponibles.
  }
  return { agentes: agentes.slice(0, 2).length ? agentes.slice(0, 2) : ['interacciones'], fueraDeAlcance: false, via: 'defecto' };
}
