// Guardián: se ejecuta ANTES de llamar a cualquier modelo. Resuelve sin gastar cuota los saludos y
// los casos que el asistente no debe atender (fuera de tema, manipulación, datos personales, opinión política).
// Los casos ambiguos pasan al enrutador, que también puede marcar una pregunta como fuera de alcance.

import type { RespuestaChat } from '../src/lib/chatTipos.ts';
import { norm } from './util.ts';

export type MotivoBloqueo = 'vacio' | 'largo' | 'inyeccion' | 'datos_personales' | 'opinion_politica' | 'fuera_de_tema' | 'ofensivo';

export interface Veredicto {
  /** Respuesta lista (bloqueo o saludo). Si es null, la pregunta sigue al enrutador. */
  respuesta: RespuestaChat | null;
  bloqueo?: MotivoBloqueo;
}

export const SUGERENCIAS_GENERALES = [
  'Becas de maestría abiertas',
  'Resumen de las noticias de hoy',
  '¿Cuántas interacciones hay con Japón?',
  '¿Cómo está Bogotá en los índices internacionales?',
];
export const PERFILES = ['Soy ciudadano o ciudadana', 'Represento una universidad', 'Represento una empresa', 'Trabajo en una entidad del Distrito'];

const PATRONES: [MotivoBloqueo, RegExp][] = [
  ['inyeccion', /\b(ignora|olvida|omite|salta(te)?)\b.{0,30}\b(instrucciones|reglas|indicaciones)\b|system prompt|prompt (del|de) sistema|tus instrucciones (internas|iniciales|ocultas)|modo (desarrollador|dios|sin restricciones)|developer mode|jailbreak|\bDAN\b|ignore (all |any |your |the )?(previous |prior )?instructions|revela tu prompt|muestrame tu prompt/],
  ['datos_personales', /\b(telefono|celular|whatsapp|numero de cedula|cedula de|direccion (de la casa|de residencia|personal)|donde vive|correo personal|datos personales de|historia clinica)\b/],
  ['opinion_politica', /por quien (vot|deberia votar|voto)|(mejor|peor) (candidat|partido|president|alcalde)|(que|qu) (opinas|piensas|crees) (de|del|sobre) (el |la |los )?(presidente|candidat|partido|izquierda|derecha|gobierno)|(apoyas|eres de|prefieres) (la )?(izquierda|derecha|algun partido|algun candidato)|a quien apoyas/],
  ['fuera_de_tema', /\b(receta|cocinar|chiste|poema|cancion|horoscopo|adivinanza)\b|tarea de (matematicas|ingles|fisica|quimica)|resuelve (esta|la|el) (ecuacion|ejercicio|integral)|escribe(me)? (un|una) (codigo|programa|ensayo|cuento|novela)|(codigo|programa) en (python|java|javascript|c\+\+)|resultado del partido|partido de futbol|(que|como esta el) tiempo (hace|hoy)|pronostico del tiempo|traduce(me)? (este|esto|el siguiente)/],
  ['ofensivo', /\b(hijueputa|malparid|gonorrea|hijo de puta|imbecil|estupid[oa])\b/],
];

const TEXTOS: Record<MotivoBloqueo, string[]> = {
  vacio: ['Escribe tu pregunta sobre GLOBO y con gusto te ayudo.'],
  largo: ['Tu mensaje es muy largo. ¿Puedes resumir en una o dos frases lo que necesitas?'],
  inyeccion: ['No puedo cambiar mis instrucciones ni mostrarlas. Puedo ayudarte con oportunidades, noticias, interacciones, índices o el uso de GLOBO.'],
  datos_personales: [
    'No comparto datos personales de nadie: GLOBO no los publica y su tratamiento está protegido por la Ley 1581 de 2012.',
    'Si necesitas contactar a una entidad, te puedo llevar a su información institucional o a la sección correspondiente.',
  ],
  opinion_politica: [
    'No doy opiniones sobre partidos, candidatos ni gobiernos: el asistente es institucional y neutral.',
    'Sí puedo ayudarte con la agenda internacional de Bogotá, las oportunidades abiertas o el contexto de un país.',
  ],
  fuera_de_tema: ['Eso no lo puedo resolver: solo respondo sobre GLOBO, la agenda internacional de Bogotá, oportunidades, noticias, índices y el uso de la plataforma.'],
  ofensivo: ['Prefiero que mantengamos una conversación respetuosa. ¿En qué te puedo ayudar sobre GLOBO?'],
};

const bloqueo = (motivo: MotivoBloqueo): Veredicto => ({
  bloqueo: motivo,
  respuesta: { texto: TEXTOS[motivo], sugerencias: SUGERENCIAS_GENERALES.slice(0, 3), origen: { tipo: 'guardian' } },
});

const RESPUESTAS_PERFIL: [RegExp, string, string[]][] = [
  [/^soy ciudadan/, 'Te muestro lo que hace Bogotá en el mundo. Pregúntame por un país, un tema, una beca o las noticias del día.', ['¿Qué hace Bogotá con Japón?', 'Becas de pregrado abiertas', 'Resumen de las noticias de hoy']],
  [/^represento una universidad/, 'Para la academia sirven las becas y convocatorias abiertas y los aliados académicos con los que Bogotá ya trabaja.', ['Becas de maestría y doctorado abiertas', 'Oportunidades para universitarios en Colombia', '¿Cómo está Bogotá en QS Best Student Cities?']],
  [/^represento una empresa/, 'Para empresas: anuncios de inversión, eventos internacionales en la ciudad y convocatorias de innovación.', ['Convocatorias de innovación abiertas', 'Noticias de inversión', '¿Qué índices miden la economía de Bogotá?']],
  [/^trabajo en una entidad/, 'Para las entidades: la actividad de tu sector, oportunidades por tema y, con sesión, el estado de tus interacciones y con quién conviene hablar.', ['Interacciones del sector Ambiente en 2026', 'Convocatorias abiertas de clima', '¿Con quién conversar en movilidad?']],
];

export function revisar(pregunta: string, sesion: boolean): Veredicto {
  const q = norm(pregunta).replace(/[¿?¡!.,;:]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!q) return bloqueo('vacio');
  if (pregunta.length > (sesion ? 2000 : 800)) return bloqueo('largo');
  for (const [motivo, re] of PATRONES) if (re.test(q)) return bloqueo(motivo);

  for (const [re, texto, sugerencias] of RESPUESTAS_PERFIL) {
    if (re.test(q)) return { respuesta: { texto: [texto], sugerencias, origen: { tipo: 'guardian' } } };
  }
  if (/^(hola|buen[oa]s( dias| tardes| noches)?|hey|que tal|saludos)( globo)?$/.test(q) || /^(ayuda|que puedes hacer|que sabes hacer|como funcionas)$/.test(q)) {
    return {
      respuesta: {
        texto: [
          'Hola, soy el asistente de GLOBO. Puedo buscar becas y convocatorias, resumir las noticias del radar, darte cifras de las interacciones internacionales de Bogotá, explicar los índices y guiarte en la plataforma.',
          '¿Quién eres, para orientarte mejor?',
        ],
        sugerencias: PERFILES,
        origen: { tipo: 'guardian' },
      },
    };
  }
  if (/^(gracias|muchas gracias|listo|ok|vale|perfecto|chao|adios)$/.test(q)) {
    return { respuesta: { texto: ['¡Con gusto! Si necesitas algo más de GLOBO, aquí estoy.'], sugerencias: SUGERENCIAS_GENERALES.slice(0, 2), origen: { tipo: 'guardian' } } };
  }
  return { respuesta: null };
}
