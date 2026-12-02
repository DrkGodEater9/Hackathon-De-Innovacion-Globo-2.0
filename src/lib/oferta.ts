// Enriquecimiento del Boletín de Oferta Internacional: a partir del texto de cada oferta se infieren país,
// oferente (y si ya es aliado de Bogotá en GLOBO), financiación, modalidad, público y temas.
// Es una inferencia por palabras clave: en producción estos campos se registran al cargar el boletín.

import { ALIADOS } from '../data/catalogos';
import oferta from '../data/oferta.json';
import { HOY } from '../data/radar';
import { OFERTAS_VIGIA_RAW } from '../data/vigia';

export interface OfertaRaw { n: string; d: string; t: string; f: string; u: string }
export interface Oferta extends OfertaRaw {
  /** Identificador estable: hash del enlace y el nombre (no depende del orden del boletín). */
  id: string;
  /** Nivel educativo (solo aplica a formación y becas). */
  nivel: string[];
  /** Quién puede aplicar según lo que dice el texto. Siempre se debe verificar en la fuente. */
  elegibilidad: string;
  estado: 'Abierta' | 'Por cerrar' | 'Cerrada';
  cierre: string;
  paises: string[];
  oferentes: string[];
  relacion: string;
  aliadoIds: string[];
  financiacion: string;
  modalidad: string;
  publico: string[];
  temas: string[];
  dias: number;
  /** De dónde viene: el boletín (por defecto) o el Vigía internacional. */
  origen?: 'boletin' | 'vigia';
  /** Id del hallazgo del Vigía que la originó. */
  hallazgoId?: string;
}

export const FUENTE_OFERTA = (oferta as { fuente: string }).fuente;
export const TOTAL_HISTORICO = (oferta as { totalHistorico: number }).totalHistorico;

const aliado = (prefijo: string) => ALIADOS.find((a) => a.nombre.startsWith(prefijo))!;
const OFERENTES_ALIADOS: [string, RegExp][] = [
  ['BID', /\bBID\b|\bIDB\b|Inter-American Development Bank|Interamericano de Desarrollo/i],
  ['Banco Mundial', /Banco Mundial|World Bank/i],
  ['CAF', /\bCAF\b/],
  ['PNUD', /\bPNUD\b|\bUNDP\b/],
  ['ONU-Hábitat', /ONU[- ]H[aá]bitat|UN[- ]Habitat/i],
  ['OIM', /\bOIM\b|\bIOM\b/],
  ['CEPAL', /\bCEPAL\b|\bECLAC\b/],
  ['OEA', /\bOEA\b|\bOAS\b/],
  ['UNICEF', /UNICEF/i],
  ['ONU Turismo', /ONU Turismo|UNWTO|UN Tourism|Organización Mundial del Turismo/i],
  ['OPS', /\bOPS\b|\bPAHO\b|paho\.org/i],
  ['Unión Europea', /Unión Europea|European Union|Horizon Europe|Comisión Europea|European Commission/i],
  ['C40', /\bC40\b/],
  ['CGLU', /\bCGLU\b|\bUCLG\b/],
  ['Metropolis', /Metropolis/i],
  ['UCCI', /\bUCCI\b/],
  ['CIDEU', /\bCIDEU\b/],
  ['ICLEI', /ICLEI/i],
  ['Bloomberg Philanthropies', /Bloomberg/i],
  ['Fulbright Colombia', /Fulbright/i],
  ['British Council', /British Council/i],
  ['JICA', /\bJICA\b/],
  ['KOICA', /\bKOICA\b/],
  ['GIZ', /\bGIZ\b/],
  ['AFD', /\bAFD\b|Agence française de développement/i],
  ['AECID', /AECID/i],
  ['Fundación Konrad Adenauer', /Konrad Adenauer/i],
  ['WWF', /\bWWF\b/],
  ['Mayors Migration Council', /Mayors Migration Council/i],
  ['Sciences Po', /Sciences Po/i],
];
const OFERENTES_NUEVOS: [string, RegExp][] = [
  ['UNESCO', /UNESCO/i], ['OCDE', /\bOCDE\b|\bOECD\b/], ['ONU Mujeres', /ONU Mujeres|UN Women/i], ['OMS', /\bOMS\b|World Health Organization/],
  ['FAO', /\bFAO\b/], ['PNUMA', /PNUMA|\bUNEP\b/], ['Fundación Gates', /Gates Foundation|Fundación Gates/i], ['Fundación Rockefeller', /Rockefeller/i],
  ['Fundación Ford', /Ford Foundation|Fundación Ford/i], ['DAAD', /\bDAAD\b/], ['Erasmus+', /Erasmus/i], ['Chevening', /Chevening/i],
  ['Google', /Google/], ['Microsoft', /Microsoft/], ['Banco Europeo de Inversiones', /European Investment Bank|Banco Europeo de Inversiones/i],
  ['IDRC', /\bIDRC\b/], ['Commonwealth', /Commonwealth/i], ['Fondo Verde para el Clima', /Green Climate Fund|Fondo Verde para el Clima/i],
  ['Universidad de Tokio', /University of Tokyo|Universidad de Tokio/i],
];
const PAISES_RE: [string, RegExp][] = [
  ['840', /Estados Unidos|EE\.? ?UU|\bUSA\b|United States|\bU\.S\./i], ['124', /Canad[aá]/i], ['484', /M[eé]xico/i], ['076', /Brasil|Brazil/i],
  ['152', /\bChile/i], ['032', /Argentina/i], ['724', /España|Spain|Spanish|Madrid|Barcelona/i], ['250', /Francia|France|French|Par[ií]s/i],
  ['276', /Alemania|German|Berl[ií]n/i], ['826', /Reino Unido|United Kingdom|\bUK\b|British|London|Londres|Chevening/i],
  ['528', /Países Bajos|Netherlands|Holanda|Dutch|Amsterdam/i], ['380', /Italia|Ital/i], ['756', /Suiza|Swiss|Switzerland|Ginebra|Geneva/i],
  ['752', /Suecia|Swed/i], ['208', /Dinamarca|Danish|Denmark/i], ['578', /Noruega|Norw/i], ['392', /Jap[oó]n|Japan|Tokyo|Tokio/i],
  ['410', /Corea|Korea/i], ['156', /China|Chinese|Beijing|Pek[ií]n|Kunming/i], ['356', /\bIndia\b/i], ['036', /Australia/i],
  ['784', /Emiratos|Dubai|\bUAE\b/i], ['170', /Colombia/i],
];
export const TEMAS_RE: [string, RegExp][] = [
  ['Clima y ambiente', /clima|climát|ambient|biodivers|sostenib|green|climate|nature|residuos/i],
  ['Movilidad', /movilidad|transport|mobility/i],
  ['Cultura y creatividad', /cultur|\barte|\bart\b|creativ|cine|film|músic|music/i],
  ['Género', /género|mujer|women|gender/i],
  ['Innovación y tecnología', /innova|tecnolog|digital|tech|startup|datos/i],
  ['Turismo', /turism|touris/i],
  ['Educación', /educa|universi|beca|scholar|maestr|doctor/i],
  ['Salud', /salud|health|cáncer|cancer/i],
  ['Migración', /migra|refug/i],
  // Sin «public» ni «pública» sueltos: capturaban «publicación», «inversión pública», «espacios públicos», etc.
  ['Gobierno y democracia', /gobierno|democra|gobernanza|governance|transparen|corrupc|sector p[uú]blico|administraci[oó]n p[uú]blica|gesti[oó]n p[uú]blica|pol[ií]ticas? p[uú]blicas?|public (sector|administration|policy|policies|service)/i],
];
const PUBLICO_RE: [string, RegExp][] = [
  ['Gobiernos locales y ciudades', /gobiernos? locales?|municip|ciudades|alcald|city|cities|local government/i],
  ['Entidades públicas', /sector público|servidores|funcionari|public sector|gobierno/i],
  ['Academia e investigación', /universidad|investigador|académic|research|doctor|maestr/i],
  ['Sociedad civil y ONG', /\bONG\b|sociedad civil|\bNGO|nonprofit|organizaciones sociales|sin ánimo de lucro/i],
  ['Empresas y emprendimiento', /startup|empresa|emprend|business|pyme/i],
  ['Jóvenes y estudiantes', /joven|youth|estudiante|student/i],
  ['Periodistas', /periodis|journalis/i],
  ['Artistas y gestores culturales', /artista|gestor(es)? cultural|artist/i],
];
export const PUBLICOS = PUBLICO_RE.map(([p]) => p);
export const TIPOS_OFERTA = ['Educación y becas', 'Subvenciones', 'Convocatorias', 'Premios'] as const;

/** Niveles educativos. «Posgrado (sin especificar)» se usa cuando el texto no dice si es maestría o doctorado. */
export const NIVELES_EDUCATIVOS = ['Pregrado', 'Maestría', 'Doctorado', 'Posdoctorado', 'Posgrado (sin especificar)', 'Curso corto o certificado', 'No aplica'] as const;
const NIVEL_RE: [string, RegExp][] = [
  ['Pregrado', /pregrado|undergrad|licenciatura|bachelor|estudiantes? universitari|carrera universitaria|t[eé]cnic[oa] profesional|tecn[oó]log/i],
  ['Maestría', /maestr[ií]a|master'?s|\bmsc\b|\bmba\b|\bLL\.?M\b|m[aá]ster/i],
  ['Doctorado', /doctorado|doctoral(?! fellow)|\bph\.? ?d\b|doctorand/i],
  ['Posdoctorado', /pos-?doc|post-?doc/i],
  ['Curso corto o certificado', /\bcursos?\b|course|mooc|diplomado|certificad|taller|workshop|webinar|bootcamp|programa de formaci|capacitaci/i],
];
const POSGRADO_RE = /posgrado|postgrad|graduate stud|estudios de posgrado/i;

/** Elegibilidad según el texto. Orden de prioridad: Colombia explícita → región → global. */
export const ELEGIBILIDADES = ['Colombia incluida explícitamente', 'América Latina y el Caribe', 'Global o países en desarrollo', 'No indica (verificar en la fuente)'] as const;
function elegibilidadDe(txt: string) {
  if (/colombia|colombian/i.test(txt)) return ELEGIBILIDADES[0];
  if (/am[eé]rica latina|latinoam[eé]ric|latin america|\bLAC\b|\bALC\b|caribe|iberoam[eé]ric|sudam[eé]ric|south america/i.test(txt)) return ELEGIBILIDADES[1];
  if (/global|todo el mundo|worldwide|cualquier pa[ií]s|all countries|pa[ií]ses en (v[ií]as de )?desarrollo|developing countries|internacional abierta|open to all|any country/i.test(txt)) return ELEGIBILIDADES[2];
  return ELEGIBILIDADES[3];
}

function nivelesDe(o: OfertaRaw, txt: string) {
  const niveles = NIVEL_RE.filter(([, re]) => re.test(txt)).map(([n]) => n);
  // «posdoctoral» contiene «doctoral»: solo se deja Doctorado si el texto lo menciona aparte.
  if (niveles.includes('Posdoctorado') && niveles.includes('Doctorado') && !/doctora|ph\.? ?d/i.test(txt.replace(/pos-?doctora\w*|post-?doctora\w*/gi, ''))) {
    niveles.splice(niveles.indexOf('Doctorado'), 1);
  }
  const academicos = niveles.filter((n) => n !== 'Curso corto o certificado');
  if (!academicos.length && POSGRADO_RE.test(txt)) niveles.unshift('Posgrado (sin especificar)');
  if (!niveles.length) return o.t === 'Educación y becas' ? ['Curso corto o certificado'] : ['No aplica'];
  return niveles;
}

/** Hash FNV-1a de 32 bits en hexadecimal: id estable para cada oferta. */
function hash(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
export const idOferta = (o: Pick<OfertaRaw, 'n' | 'u'>) => `OF-${hash(`${o.u}|${o.n}`)}`;

export const diasEntre = (desde: string, hasta: string) => Math.round((new Date(hasta).getTime() - new Date(desde).getTime()) / 864e5);
export const estadoOferta = (dias: number): Oferta['estado'] => (dias < 0 ? 'Cerrada' : dias <= 15 ? 'Por cerrar' : 'Abierta');
export const cierreOferta = (dias: number) =>
  dias < 0 ? 'Ya cerró' : dias <= 7 ? 'En los próximos 7 días' : dias <= 30 ? 'En los próximos 30 días' : dias <= 90 ? 'En 1 a 3 meses' : 'En más de 3 meses';

/** Enriquece una oferta del boletín. Se usa en la página, en el asistente y al cargar ofertas nuevas en las hojas (admin cargar_ofertas). */
/** Corrige enlaces del boletín: varios vienen como "http://https://…" o sin https. */
export const normalizarEnlace = (u: string) => u.trim().replace(/^https?:\/\/(?=https?:\/\/)/i, '').replace(/^http:\/\//i, 'https://');

export function enriquecerOferta(raw: OfertaRaw, hoy: string = HOY): Oferta {
  const o = { ...raw, u: normalizarEnlace(raw.u) };
  const txt = `${o.n} ${o.d} ${o.u}`;
  const dias = diasEntre(hoy, o.f);
  const aliados = OFERENTES_ALIADOS.filter(([, re]) => re.test(txt)).map(([p]) => aliado(p));
  const nuevos = OFERENTES_NUEVOS.filter(([, re]) => re.test(txt)).map(([n]) => n);
  const financiacion = /recursos económicos:\s*no|no ofrece recursos|no se especifica monto|no se informa financ|sin monto|gratuit|free/i.test(o.d)
    ? 'Sin financiación o gratuita'
    : /USD|US\$|EUR|€|CHF|£|\bCOP\b|\$\s?\d|millones|financia|subvenci|grant|beca|premio de/i.test(txt) ? 'Con financiación o premio' : 'No informa';
  return {
    ...o,
    id: idOferta(o),
    nivel: nivelesDe(o, txt),
    elegibilidad: elegibilidadDe(txt),
    dias,
    estado: estadoOferta(dias),
    cierre: cierreOferta(dias),
    paises: PAISES_RE.filter(([, re]) => re.test(txt)).map(([iso]) => iso),
    oferentes: [...aliados.map((a) => a.nombre), ...nuevos],
    aliadoIds: aliados.map((a) => a.id),
    relacion: aliados.length ? 'Oferente ya es aliado de Bogotá' : nuevos.length ? 'Oferente aún no es aliado' : 'Oferente sin identificar',
    financiacion,
    modalidad: /virtual|en línea|online|remot|MOOC|webinar/i.test(txt) ? 'Virtual' : /presencial|in person|on-site/i.test(txt) ? 'Presencial' : 'No indica',
    publico: PUBLICO_RE.filter(([, re]) => re.test(txt)).map(([p]) => p),
    temas: TEMAS_RE.filter(([, re]) => re.test(txt)).map(([t]) => t),
  };
}

// El boletín trae algunas ofertas repetidas exactamente (mismo nombre y enlace): se deja una.
export const OFERTAS: Oferta[] = [
  ...new Map((oferta as { items: OfertaRaw[] }).items.map((o) => enriquecerOferta(o)).map((o) => [o.id, o] as const)).values(),
  // Hallazgos del Vigía internacional publicados como oportunidad (en la demo, simulados; ver src/data/vigia.ts).
  ...OFERTAS_VIGIA_RAW.map((o) => enriquecerOferta(o)),
];
