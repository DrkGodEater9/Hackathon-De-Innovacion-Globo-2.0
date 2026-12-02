// Radar internacional de GLOBO 2.0: actualidad diaria, proyectos de Bogotá y contexto estratégico.
// TODO EL CONTENIDO DE ESTE ARCHIVO ES SIMULADO para el prototipo. Los titulares no son noticias reales.
// En producción el radar se alimenta cada día de fuentes definidas por la Consejería (agencias de noticias,
// prensa del Distrito, sitios oficiales de aliados y redes de ciudades) y un modelo clasifica cada nota.

import type { FuenteNoticia } from '../lib/chatTipos';
import { CANCILLERIA, PORTAL_BOGOTA, SITIOS_OFICIALES } from './fuentes';
import { FUENTES_VIGIA, HALLAZGOS_PUBLICABLES } from './vigia';

/** Fecha de corte del prototipo: el radar se muestra como si se hubiera actualizado hoy a las 6:00. */
export const HOY = '2026-11-30';

export type Ambito =
  | 'Proyectos de Bogotá'
  | 'Eventos y producciones'
  | 'Inversión y anuncios'
  | 'Contexto geopolítico'
  | 'Ciudades y redes'
  | 'Cooperación';
export const AMBITOS: Ambito[] = ['Proyectos de Bogotá', 'Eventos y producciones', 'Inversión y anuncios', 'Contexto geopolítico', 'Ciudades y redes', 'Cooperación'];

export type Senal = 'oportunidad' | 'riesgo' | 'seguimiento';
export const SENALES: Record<Senal, { label: string; cls: string; icon: 'star' | 'alert' | 'eye' }> = {
  oportunidad: { label: 'Oportunidad', cls: 'chip-ok', icon: 'star' },
  riesgo: { label: 'Riesgo', cls: 'chip-back', icon: 'alert' },
  seguimiento: { label: 'Seguimiento', cls: 'chip-cdri', icon: 'eye' },
};

/** Proyectos estratégicos de Bogotá que el radar sigue (Bogotá como base). */
export interface Proyecto {
  id: string;
  nombre: string;
  sector: string;
  claves: string[]; // palabras para cruzar con las interacciones de GLOBO
}
export const PROYECTOS: Proyecto[] = [
  { id: 'metro', nombre: 'Línea 1 del Metro de Bogotá', sector: 'Movilidad', claves: ['transporte masivo', 'movilidad sostenible'] },
  { id: 'electrica', nombre: 'Flota eléctrica de TransMilenio', sector: 'Movilidad', claves: ['buses eléctricos'] },
  { id: 'cuidado', nombre: 'Sistema Distrital de Cuidado', sector: 'Mujer', claves: ['sistema de cuidado', 'equidad de género'] },
  { id: 'centro', nombre: 'Revitalización del centro de Bogotá', sector: 'Hábitat', claves: ['revitalización del centro', 'renovación urbana', 'patrimonio cultural'] },
  { id: 'clima', nombre: 'Plan de acción climática', sector: 'Ambiente', claves: ['acción climática', 'calidad del aire', 'biodiversidad urbana'] },
  { id: 'destino', nombre: 'Bogotá destino de eventos y rodajes', sector: 'Desarrollo Económico, Industria y Turismo', claves: ['turismo sostenible', 'promoción de destino', 'economía creativa', 'festivales internacionales'] },
];

export interface Noticia {
  id: string;
  fecha: string;
  hora: string;
  titular: string;
  resumen: string;
  ambito: Ambito;
  senal: Senal;
  paises: string[]; // ISO numérico
  aliados: string[]; // nombre exacto del aliado en el catálogo
  proyecto?: string; // id de PROYECTOS
  lectura: string; // lectura estratégica para Bogotá
  /** Fuente: en las simuladas es el sitio oficial del organismo relacionado (tipo 'referencia'), nunca una nota inventada. */
  fuente: FuenteNoticia;
  /** Imagen de la noticia. En las simuladas es una ilustración propia por ámbito (public/radar). */
  imagen: string;
  imagenAlt: string;
  /** Enlace a la nota original. Vacío en las simuladas. */
  url?: string;
  simulada: boolean;
  /** radar (ingesta RSS), vigia (Vigía internacional) o simulada (prototipo). */
  origen?: 'radar' | 'vigia' | 'simulada';
  /** Id del hallazgo del Vigía que la originó. */
  hallazgoId?: string;
  /** Con qué objetivo y programas del Plan Distrital de Desarrollo se relaciona (lo clasifica la IA al ingerirla; sin él se calcula por palabras). */
  pdd?: { objetivo: number | null; programas: number[]; motivo?: string };
}

/** Ilustración propia por ámbito (sin derechos de terceros). En producción se usa la og:image de la nota original. */
export const IMAGEN_AMBITO: Record<Ambito, string> = {
  'Proyectos de Bogotá': 'radar/proyectos.svg',
  'Eventos y producciones': 'radar/eventos.svg',
  'Inversión y anuncios': 'radar/inversion.svg',
  'Contexto geopolítico': 'radar/geopolitica.svg',
  'Ciudades y redes': 'radar/ciudades.svg',
  Cooperación: 'radar/cooperacion.svg',
};

function fuenteSimulada(ambito: Ambito, aliados: string[]): FuenteNoticia {
  const conSitio = aliados.find((a) => SITIOS_OFICIALES[a]);
  if (conSitio) return { nombre: `Sitio oficial: ${conSitio}`, url: SITIOS_OFICIALES[conSitio], tipo: 'referencia' };
  const base = ambito === 'Contexto geopolítico' ? CANCILLERIA : PORTAL_BOGOTA;
  return { nombre: base.nombre, url: base.url, tipo: 'referencia' };
}

let n = 0;
const N = (fecha: string, hora: string, ambito: Ambito, senal: Senal, titular: string, resumen: string, lectura: string, rel: { paises?: string[]; aliados?: string[]; proyecto?: string } = {}): Noticia => ({
  id: `N-${String(++n).padStart(3, '0')}`, fecha, hora, ambito, senal, titular, resumen, lectura,
  paises: rel.paises ?? [], aliados: rel.aliados ?? [], proyecto: rel.proyecto,
  fuente: fuenteSimulada(ambito, rel.aliados ?? []),
  imagen: IMAGEN_AMBITO[ambito],
  imagenAlt: `Ilustración de la sección ${ambito}`,
  simulada: true,
});

export const NOTICIAS: Noticia[] = [
  // ---- Hoy
  N('2026-11-30', '05:40', 'Proyectos de Bogotá', 'oportunidad',
    'Delegación técnica asiática pide conocer el avance de la Línea 1 del Metro',
    'Una misión de operadores de transporte solicitó una agenda en Bogotá para el primer trimestre de 2027.',
    'Bogotá ya tiene historial con aliados de Corea y Japón en movilidad: conviene preparar una agenda conjunta con la Empresa Metro.',
    { paises: ['410', '392'], aliados: ['KOICA Agencia de Cooperación de Corea', 'JICA Agencia de Cooperación Internacional del Japón'], proyecto: 'metro' }),
  N('2026-11-30', '06:10', 'Eventos y producciones', 'oportunidad',
    'Productora internacional confirma rodaje de una serie en el centro histórico',
    'El rodaje ocuparía 6 semanas en La Candelaria y contrataría personal técnico local.',
    'Registrar como «Producción audiovisual (rodaje)» y medir el impacto para el índice de destinos culturales.',
    { paises: ['840'], aliados: ['Andes Norte Studios (productora ficticia)'], proyecto: 'destino' }),
  N('2026-11-30', '06:30', 'Cooperación', 'oportunidad',
    'Fondo europeo abre ventana para ciudades latinoamericanas en adaptación climática',
    'La convocatoria financia pilotos de soluciones basadas en la naturaleza hasta por 2 millones de euros.',
    'Encaja con el Plan de acción climática. Bogotá ha trabajado antes con la Unión Europea y C40 en el tema.',
    { aliados: ['Unión Europea', 'C40 Grupo de Liderazgo Climático'], proyecto: 'clima' }),
  N('2026-11-30', '07:00', 'Contexto geopolítico', 'seguimiento',
    'Cumbre birregional prepara una agenda urbana entre América Latina y Europa',
    'Los ministros de exteriores discutirán una línea dedicada a ciudades y gobiernos locales.',
    'Momento para que Bogotá proponga su experiencia en cuidado y movilidad como caso birregional.',
    { paises: ['724', '250', '276'], aliados: ['Unión Europea'] }),
  // ---- Últimos días
  N('2026-11-29', '18:20', 'Inversión y anuncios', 'oportunidad',
    'Empresa nórdica de servicios tecnológicos evalúa sede regional en Bogotá',
    'La compañía compara Bogotá, Ciudad de México y Lima para un centro de 800 empleos.',
    'Coordinar con Invest in Bogotá y la SDDE. Los índices de talento y costo de vida pesan en la decisión.',
    { paises: ['752'], aliados: ['Nordtech Services (empresa ficticia)'] }),
  N('2026-11-29', '11:05', 'Ciudades y redes', 'oportunidad',
    'Red de grandes metrópolis abre postulaciones para su comité de innovación',
    'Las ciudades miembro pueden postular a una vicepresidencia temática para 2027-2029.',
    'Bogotá es miembro activo: una vicepresidencia fortalece su posicionamiento en los índices de influencia.',
    { aliados: ['Metropolis Asociación Mundial de Grandes Metrópolis'] }),
  N('2026-11-29', '09:30', 'Proyectos de Bogotá', 'seguimiento',
    'Prensa internacional destaca el Sistema Distrital de Cuidado como referente',
    'Un reportaje comparó modelos de cuidado de cinco capitales y ubicó a Bogotá entre los más integrales.',
    'Oportunidad de vocería: registrar como «Vocería, publicación o ranking».',
    { aliados: ['ONU-Hábitat'], proyecto: 'cuidado' }),
  N('2026-11-28', '16:45', 'Contexto geopolítico', 'riesgo',
    'Agencia de cooperación europea anuncia revisión de prioridades geográficas para 2027',
    'La revisión podría reducir la cartera para países de renta media alta.',
    'Bogotá tiene proyectos vigentes con agencias europeas: revisar compromisos y diversificar financiadores.',
    { paises: ['276', '250'], aliados: ['GIZ Cooperación Alemana', 'AFD Agencia Francesa de Desarrollo'] }),
  N('2026-11-28', '10:15', 'Eventos y producciones', 'oportunidad',
    'Bogotá, finalista para ser sede de un congreso médico internacional en 2028',
    'El evento reuniría a 4.500 delegados de 60 países durante cinco días.',
    'Impacta directamente el ranking de turismo de reuniones (ICCA). Coordinar con el IDT y el Bureau de Convenciones.',
    { aliados: ['ICCA Asociación Internacional de Congresos y Convenciones'], proyecto: 'destino' }),
  N('2026-11-27', '19:00', 'Inversión y anuncios', 'oportunidad',
    'Nueva ruta directa conectará a Bogotá con Toronto desde junio',
    'La aerolínea anunció cuatro frecuencias semanales.',
    'Conectividad aérea: alimenta los índices de turismo y negocios. Registrar en la nueva tipología.',
    { paises: ['124'], aliados: ['Air Canada'], proyecto: 'destino' }),
  N('2026-11-27', '08:20', 'Cooperación', 'seguimiento',
    'Banco multilateral publica evaluación de programas de transporte urbano en la región',
    'El informe cita los cables aéreos de Bogotá como experiencia replicable.',
    'Usar el informe como respaldo en la gestión de recursos para la flota eléctrica.',
    { aliados: ['BID Banco Interamericano de Desarrollo', 'Banco Mundial'], proyecto: 'electrica' }),
  N('2026-11-26', '14:00', 'Ciudades y redes', 'oportunidad',
    'Ciudades iberoamericanas preparan encuentro sobre revitalización de centros históricos',
    'La reunión se realizaría en Madrid en marzo y busca ciudades anfitrionas de talleres.',
    'Bogotá puede ofrecer la experiencia del centro y del Bronx Distrito Creativo.',
    { paises: ['724'], aliados: ['UCCI Unión de Ciudades Capitales Iberoamericanas', 'Ayuntamiento de Madrid'], proyecto: 'centro' }),
  N('2026-11-26', '09:10', 'Contexto geopolítico', 'seguimiento',
    'Nueva estrategia de cooperación de Corea prioriza movilidad eléctrica en América Latina',
    'El documento menciona proyectos con ciudades capitales de la región.',
    'Bogotá tiene relación activa con aliados coreanos en movilidad: alinear la próxima solicitud con esta prioridad.',
    { paises: ['410'], aliados: ['KOICA Agencia de Cooperación de Corea', 'Gobierno Metropolitano de Seúl'], proyecto: 'electrica' }),
  N('2026-11-25', '17:30', 'Eventos y producciones', 'seguimiento',
    'Festival de teatro anuncia 22 países invitados para su próxima edición',
    'La organización espera más de un millón de asistentes.',
    'Registrar como «Evento cultural o festival» y preparar agenda de diplomacia cultural.',
    { paises: ['724', '484', '076'], proyecto: 'destino' }),
  N('2026-11-25', '10:00', 'Proyectos de Bogotá', 'riesgo',
    'Medición internacional de calidad del aire ubica a Bogotá por encima del promedio regional',
    'El informe señala episodios de contaminación en temporada seca.',
    'Afecta índices de sostenibilidad. Reforzar la agenda con aliados de calidad del aire.',
    { aliados: ['C40 Grupo de Liderazgo Climático', 'Bloomberg Philanthropies'], proyecto: 'clima' }),
  N('2026-11-24', '15:20', 'Inversión y anuncios', 'seguimiento',
    'Fabricante japonés de movilidad eléctrica explora alianzas con ciudades andinas',
    'La empresa busca pilotos de buses y carga eléctrica en tres ciudades.',
    'Explorar con TransMilenio; antes, revisar debida diligencia de la empresa.',
    { paises: ['392'], aliados: ['Kaito Mobility (empresa ficticia)'], proyecto: 'electrica' }),
  N('2026-11-24', '08:45', 'Ciudades y redes', 'oportunidad',
    'Red de ciudades sobre migración abre fondo para integración laboral',
    'El fondo apoya proyectos de ciudades receptoras de población migrante.',
    'Bogotá ha trabajado con el Mayors Migration Council y OIM: postular con la SDIS.',
    { aliados: ['Mayors Migration Council', 'OIM Organización Internacional para las Migraciones'] }),
  N('2026-11-23', '12:00', 'Contexto geopolítico', 'seguimiento',
    'Gira presidencial por Asia incluye reuniones sobre infraestructura urbana',
    'La agenda incluye encuentros con agencias de cooperación y bancos de desarrollo.',
    'Proponer a Cancillería temas de Bogotá (metro, movilidad eléctrica) para la agenda.',
    { paises: ['156', '410', '392'], aliados: ['Ministerio de Relaciones Exteriores de Colombia'], proyecto: 'metro' }),
  N('2026-11-22', '10:30', 'Cooperación', 'oportunidad',
    'Agencia española abre línea de cooperación en igualdad de género para gobiernos locales',
    'Financia asistencia técnica y formación a equipos de gobiernos de ciudad.',
    'Encaja con el Sistema Distrital de Cuidado; la AECID ya es aliada de Bogotá.',
    { paises: ['724'], aliados: ['AECID Agencia Española de Cooperación'], proyecto: 'cuidado' }),
  N('2026-11-21', '16:00', 'Eventos y producciones', 'oportunidad',
    'Circuito internacional de ciclismo evalúa a Bogotá como sede de una etapa',
    'La decisión se tomará en febrero y depende de garantías de seguridad y logística.',
    'Registrar como «Evento deportivo». Coordinar con IDRD y movilidad.',
    { paises: ['250', '380'], proyecto: 'destino' }),
  N('2026-11-20', '09:00', 'Contexto geopolítico', 'riesgo',
    'Tensiones comerciales globales encarecen insumos para buses eléctricos',
    'Analistas prevén alzas en baterías durante 2027.',
    'Considerar el riesgo de costos en la gestión de cooperación para la flota eléctrica.',
    { paises: ['156', '840'], proyecto: 'electrica' }),
  N('2026-11-19', '11:40', 'Ciudades y redes', 'seguimiento',
    'Ciudad de México y São Paulo lanzan alianza de datos urbanos abiertos',
    'Ambas ciudades compartirán estándares de datos de movilidad y seguridad.',
    'Bogotá puede sumarse: aporta a los índices de ciudad inteligente.',
    { paises: ['484', '076'], aliados: ['Ciudad de México', 'Prefeitura de São Paulo'] }),
  N('2026-11-18', '14:15', 'Inversión y anuncios', 'oportunidad',
    'Plataforma de viajes anuncia campaña global de destinos emergentes con Bogotá',
    'La campaña se mostraría en 12 mercados emisores.',
    'Registrar como «Promoción turística de destino» y medir llegadas.',
    { paises: ['840'], aliados: ['Expedia Group'], proyecto: 'destino' }),
  N('2026-11-17', '10:00', 'Cooperación', 'seguimiento',
    'Agencia japonesa publica resultados de su programa de gestión del riesgo en ciudades',
    'El programa formó a más de 300 funcionarios de la región.',
    'Bogotá participó en ediciones anteriores; evaluar nuevos cupos.',
    { paises: ['392'], aliados: ['JICA Agencia de Cooperación Internacional del Japón'] }),
];

// Hallazgos del Vigía de tipo noticia (en la demo, simulados): se publican en el radar.
for (const h of HALLAZGOS_PUBLICABLES.filter((x) => x.clasificacion.tipo === 'noticia')) {
  const c = h.clasificacion;
  const f = FUENTES_VIGIA.find((x) => x.id === h.fuenteId)!;
  const ambito: Ambito = c.pdd.proyecto_estrategico ? 'Proyectos de Bogotá' : 'Cooperación';
  NOTICIAS.push({
    id: h.id, fecha: h.fecha, hora: '06:00', titular: h.titulo, resumen: c.resumen, ambito, senal: 'seguimiento', paises: [],
    aliados: c.aliado ? [c.aliado] : [], proyecto: c.pdd.proyecto_estrategico ?? undefined, lectura: c.lectura,
    fuente: { nombre: `Sitio oficial: ${f.nombre}`, url: h.url, tipo: 'referencia' },
    imagen: IMAGEN_AMBITO[ambito], imagenAlt: `Ilustración de la sección ${ambito}`, simulada: true, origen: 'vigia', hallazgoId: h.id,
  });
}
NOTICIAS.sort((a, b) => `${b.fecha} ${b.hora}`.localeCompare(`${a.fecha} ${a.hora}`));

/** Contactos que han buscado a Bogotá y aún no son aliados: se evalúan antes de conversar. Todos son FICTICIOS. */
export interface Prospecto {
  nombre: string;
  pais: string | null;
  naturaleza: string;
  motivo: string;
  alertas: { tipo: 'grave' | 'moderada'; texto: string }[];
}
export const PROSPECTOS: Prospecto[] = [
  { nombre: 'Grupo Inversor Meridiano (ficticio)', pais: null, naturaleza: 'Empresa', motivo: 'Propone financiar parqueaderos subterráneos a cambio de concesión.',
    alertas: [{ tipo: 'grave', texto: 'Coincidencia en una lista restrictiva internacional (simulada).' }, { tipo: 'moderada', texto: 'Sin estados financieros públicos.' }] },
  { nombre: 'Fundación Horizonte Global (ficticia)', pais: null, naturaleza: 'ESAL / ONG / fundación', motivo: 'Ofrece donar tabletas para colegios con publicidad de marca.',
    alertas: [{ tipo: 'grave', texto: 'Investigación periodística por uso indebido de donaciones (simulada).' }] },
  { nombre: 'Consorcio Atlas Infraestructura (ficticio)', pais: null, naturaleza: 'Empresa', motivo: 'Busca reunión con la Alcaldía sobre el metro.',
    alertas: [{ tipo: 'moderada', texto: 'Participa en una licitación distrital abierta: posible conflicto de interés (simulado).' }] },
  { nombre: 'Instituto Ciudades Futuras (ficticio)', pais: null, naturaleza: 'Academia', motivo: 'Propone un estudio conjunto sobre movilidad activa.',
    alertas: [{ tipo: 'moderada', texto: 'Representante legal sin información verificable.' }] },
  { nombre: 'Red Andina de Innovación Urbana (ficticia)', pais: null, naturaleza: 'Red / organismo multilateral', motivo: 'Invita a Bogotá a ser miembro fundador.', alertas: [] },
  { nombre: 'Kaito Mobility (empresa ficticia)', pais: '392', naturaleza: 'Empresa', motivo: 'Busca piloto de carga eléctrica con TransMilenio.', alertas: [] },
];
