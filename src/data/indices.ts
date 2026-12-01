// Índices internacionales para posicionar a Bogotá, organizados por los 15 sectores del Distrito.
// Los índices, sus organizaciones y lo que miden son reales. LAS POSICIONES SON ILUSTRATIVAS:
// en producción se cargan desde cada publicación oficial, con su fecha y enlace.

import type { SECTORES } from './catalogos';

export type Sector = (typeof SECTORES)[number];
export type Dimension = 'Influencia global' | 'Economía e inversión' | 'Talento e innovación' | 'Turismo y eventos' | 'Calidad de vida' | 'Sostenibilidad' | 'Gobernanza e instituciones';
export const DIMENSIONES: Dimension[] = ['Influencia global', 'Economía e inversión', 'Talento e innovación', 'Turismo y eventos', 'Calidad de vida', 'Sostenibilidad', 'Gobernanza e instituciones'];

export const PARES = ['Bogotá', 'Ciudad de México', 'São Paulo', 'Santiago', 'Buenos Aires', 'Lima', 'Medellín'] as const;

export interface Indice {
  id: string;
  nombre: string;
  organizacion: string;
  url: string;
  dimension: Dimension;
  /** Mide a la ciudad o al país (en los nacionales, la posición es la de Colombia). */
  alcance: 'Ciudad' | 'País';
  /** Sectores del Distrito responsables de mover el índice. */
  sectores: Sector[];
  mide: string;
  ciudades: number; // ciudades (o países) evaluados
  /** Posición por edición (año → puesto). Ilustrativo. */
  serie: [string, number][];
  /** true si un puesto cercano a 1 es un problema (p. ej. congestión). */
  inverso?: boolean;
  /** Posición de los pares en la última edición (ilustrativo). null = no evaluada. */
  pares: Partial<Record<(typeof PARES)[number], number | null>>;
  /** Tipos de interacción de GLOBO que aportan a este índice. */
  aportan: string[];
  palancas: string[];
}

export const INDICES: Indice[] = [
  {
    id: 'kearney', nombre: 'Global Cities Index', organizacion: 'Kearney', url: 'https://www.kearney.com/service/global-business-policy-council/gcr',
    dimension: 'Influencia global', alcance: 'Ciudad', sectores: ['Gestión Pública', 'Desarrollo Económico, Industria y Turismo', 'Cultura, Recreación y Deporte'],
    mide: 'Actividad empresarial, capital humano, información, experiencia cultural y compromiso político.', ciudades: 156,
    serie: [['2022', 68], ['2023', 64], ['2024', 61], ['2025', 59], ['2026', 57]],
    pares: { 'Ciudad de México': 37, 'São Paulo': 31, Santiago: 54, 'Buenos Aires': 25, Lima: 73, Medellín: 112 },
    aportan: ['Membresía o liderazgo en red de ciudades', 'Congreso o evento de negocios (MICE)', 'Visita oficial recibida', 'Participación en evento internacional'],
    palancas: ['Más eventos y congresos internacionales en la ciudad', 'Presencia de Bogotá en cargos directivos de redes de ciudades', 'Sedes de organismos internacionales'],
  },
  {
    id: 'iese', nombre: 'Cities in Motion Index', organizacion: 'IESE Business School', url: 'https://www.iese.edu/',
    dimension: 'Influencia global', alcance: 'Ciudad', sectores: ['Gestión Pública', 'Gobierno', 'Planeación', 'Integración Social', 'Ambiente', 'Movilidad'],
    mide: 'Nueve dimensiones: economía, capital humano, cohesión social, ambiente, gobernanza, planificación, proyección internacional, tecnología y movilidad.', ciudades: 183,
    serie: [['2022', 126], ['2023', 123], ['2024', 121], ['2025', 118], ['2026', 116]],
    pares: { 'Ciudad de México': 115, 'São Paulo': 117, Santiago: 69, 'Buenos Aires': 93, Lima: 139, Medellín: 131 },
    aportan: ['Intercambio de conocimiento y buenas prácticas', 'Vocería, publicación o ranking', 'Asistencia técnica'],
    palancas: ['Mejorar la proyección internacional (eventos, conectividad aérea)', 'Publicar datos abiertos de movilidad y gobernanza'],
  },
  {
    id: 'oxford', nombre: 'Global Cities Index', organizacion: 'Oxford Economics', url: 'https://www.oxfordeconomics.com/global-cities-index/',
    dimension: 'Economía e inversión', alcance: 'Ciudad', sectores: ['Desarrollo Económico, Industria y Turismo', 'Hacienda'],
    mide: 'Economía, capital humano, calidad de vida, ambiente y gobernanza de 1.000 ciudades.', ciudades: 1000,
    serie: [['2024', 318], ['2025', 305], ['2026', 296]],
    pares: { 'Ciudad de México': 262, 'São Paulo': 228, Santiago: 271, 'Buenos Aires': 249, Lima: 384, Medellín: 402 },
    aportan: ['Anuncio de inversión extranjera', 'Misión comercial o rueda de negocios'],
    palancas: ['Atraer sedes regionales de empresas', 'Mostrar el capital humano bilingüe y técnico de la ciudad', 'Finanzas públicas sostenibles'],
  },
  {
    id: 'startupblink', nombre: 'Global Startup Ecosystem Index', organizacion: 'StartupBlink', url: 'https://www.startupblink.com/',
    dimension: 'Talento e innovación', alcance: 'Ciudad', sectores: ['Desarrollo Económico, Industria y Turismo', 'Gestión Pública'],
    mide: 'Cantidad y calidad de startups y entorno de negocios de cada ecosistema.', ciudades: 1000,
    serie: [['2022', 82], ['2023', 74], ['2024', 69], ['2025', 63], ['2026', 60]],
    pares: { 'Ciudad de México': 38, 'São Paulo': 26, Santiago: 77, 'Buenos Aires': 55, Lima: 142, Medellín: 118 },
    aportan: ['Misión comercial o rueda de negocios', 'Formación, becas y capacitación', 'Premio o reconocimiento'],
    palancas: ['Ruedas de inversión con fondos internacionales', 'Programas de aceleración con aliados de cooperación'],
  },
  {
    id: 'qs', nombre: 'QS Best Student Cities', organizacion: 'QS Quacquarelli Symonds', url: 'https://www.topuniversities.com/city-rankings',
    dimension: 'Talento e innovación', alcance: 'Ciudad', sectores: ['Educación'],
    mide: 'Universidades, mezcla estudiantil, opinión de empleadores, costo y calidad de vida para estudiantes.', ciudades: 150,
    serie: [['2023', 79], ['2024', 75], ['2025', 72], ['2026', 74]],
    pares: { 'Ciudad de México': 54, 'São Paulo': 58, Santiago: 47, 'Buenos Aires': 23, Lima: 101, Medellín: null },
    aportan: ['Formación, becas y capacitación', 'Intercambio de conocimiento y buenas prácticas'],
    palancas: ['Movilidad académica con universidades aliadas', 'Bilingüismo en colegios oficiales'],
  },
  {
    id: 'icca', nombre: 'Country & City Rankings', organizacion: 'ICCA (Asociación Internacional de Congresos y Convenciones)', url: 'https://www.iccaworld.org/',
    dimension: 'Turismo y eventos', alcance: 'Ciudad', sectores: ['Desarrollo Económico, Industria y Turismo'],
    mide: 'Número de congresos de asociaciones internacionales realizados en cada ciudad.', ciudades: 400,
    serie: [['2022', 61], ['2023', 52], ['2024', 47], ['2025', 44], ['2026', 41]],
    pares: { 'Ciudad de México': 49, 'São Paulo': 54, Santiago: 46, 'Buenos Aires': 18, Lima: 58, Medellín: 112 },
    aportan: ['Congreso o evento de negocios (MICE)', 'Feria o exposición'],
    palancas: ['Postular a Bogotá como sede de congresos de asociaciones', 'Registrar en GLOBO cada congreso para medirlo'],
  },
  {
    id: 'euromonitor', nombre: 'Top 100 City Destinations', organizacion: 'Euromonitor International', url: 'https://www.euromonitor.com/',
    dimension: 'Turismo y eventos', alcance: 'Ciudad', sectores: ['Desarrollo Económico, Industria y Turismo', 'Cultura, Recreación y Deporte'],
    mide: 'Desempeño económico y turístico, infraestructura, política turística, salud y sostenibilidad del destino.', ciudades: 100,
    serie: [['2023', 88], ['2024', 83], ['2025', 79], ['2026', 76]],
    pares: { 'Ciudad de México': 41, 'São Paulo': 67, Santiago: 85, 'Buenos Aires': 52, Lima: 81, Medellín: null },
    aportan: ['Promoción turística de destino', 'Conectividad aérea', 'Evento cultural o festival', 'Producción audiovisual (rodaje)', 'Evento deportivo'],
    palancas: ['Nuevas rutas aéreas directas', 'Rodajes, festivales y eventos deportivos que muestran la ciudad'],
  },
  {
    id: 'eiu', nombre: 'Global Liveability Index', organizacion: 'Economist Intelligence Unit', url: 'https://www.eiu.com/n/campaigns/global-liveability-index/',
    dimension: 'Calidad de vida', alcance: 'Ciudad', sectores: ['Salud', 'Educación', 'Cultura, Recreación y Deporte', 'Hábitat'],
    mide: 'Estabilidad, salud, cultura y ambiente, educación e infraestructura.', ciudades: 173,
    serie: [['2022', 129], ['2023', 127], ['2024', 125], ['2025', 124], ['2026', 124]],
    pares: { 'Ciudad de México': 117, 'São Paulo': 113, Santiago: 87, 'Buenos Aires': 72, Lima: 120, Medellín: null },
    aportan: ['Asistencia técnica', 'Intercambio de conocimiento y buenas prácticas'],
    palancas: ['Cooperación en salud pública y atención primaria', 'Infraestructura cultural y de espacio público'],
  },
  {
    id: 'cpi', nombre: 'City Prosperity Index', organizacion: 'ONU-Hábitat', url: 'https://unhabitat.org/',
    dimension: 'Calidad de vida', alcance: 'Ciudad', sectores: ['Planeación', 'Hábitat', 'Integración Social'],
    mide: 'Productividad, infraestructura, calidad de vida, equidad e inclusión social, sostenibilidad ambiental y gobernanza urbana.', ciudades: 500,
    serie: [['2022', 214], ['2024', 198], ['2026', 187]],
    pares: { 'Ciudad de México': 176, 'São Paulo': 165, Santiago: 121, 'Buenos Aires': 133, Lima: 241, Medellín: 192 },
    aportan: ['Asistencia técnica', 'Intercambio de conocimiento y buenas prácticas', 'Cooperación Sur-Sur y triangular'],
    palancas: ['Vivienda social y revitalización con apoyo multilateral', 'Medición de equidad por localidad con datos abiertos'],
  },
  {
    id: 'losi', nombre: 'Local Online Service Index (LOSI)', organizacion: 'ONU · Departamento de Asuntos Económicos y Sociales', url: 'https://publicadministration.un.org/egovkb/',
    dimension: 'Gobernanza e instituciones', alcance: 'Ciudad', sectores: ['Gestión Pública', 'Gobierno', 'Hacienda'],
    mide: 'Calidad de los portales y servicios en línea de los gobiernos de ciudad: contenido, servicios, participación y tecnología.', ciudades: 193,
    serie: [['2020', 48], ['2022', 35], ['2024', 27], ['2026', 22]],
    pares: { 'Ciudad de México': 31, 'São Paulo': 18, Santiago: 40, 'Buenos Aires': 9, Lima: 72, Medellín: null },
    aportan: ['Asistencia técnica', 'Intercambio de conocimiento y buenas prácticas', 'Premio o reconocimiento'],
    palancas: ['Trámites 100 % en línea', 'Datos abiertos con diccionario y fecha de corte (como los de GLOBO 2.0)'],
  },
  {
    id: 'safe', nombre: 'Safe Cities Index', organizacion: 'Economist Impact', url: 'https://impact.economist.com/',
    dimension: 'Calidad de vida', alcance: 'Ciudad', sectores: ['Seguridad, Convivencia y Justicia', 'Salud', 'Mujer'],
    mide: 'Seguridad digital, sanitaria, de infraestructura, personal y ambiental.', ciudades: 60,
    serie: [['2019', 51], ['2021', 48], ['2026', 46]],
    pares: { 'Ciudad de México': 49, 'São Paulo': 44, Santiago: 38, 'Buenos Aires': 34, Lima: 53, Medellín: null },
    aportan: ['Asistencia técnica', 'Intercambio de conocimiento y buenas prácticas', 'Formación, becas y capacitación'],
    palancas: ['Cooperación en prevención del delito y atención de emergencias', 'Ciudades seguras para las mujeres'],
  },
  {
    id: 'tomtom', nombre: 'Traffic Index', organizacion: 'TomTom', url: 'https://www.tomtom.com/traffic-index/',
    dimension: 'Calidad de vida', alcance: 'Ciudad', sectores: ['Movilidad'], inverso: true,
    mide: 'Tiempo perdido por congestión vehicular. Un puesto cercano a 1 indica más congestión.', ciudades: 500,
    serie: [['2022', 2], ['2023', 3], ['2024', 5], ['2025', 6], ['2026', 8]],
    pares: { 'Ciudad de México': 4, 'São Paulo': 22, Santiago: 41, 'Buenos Aires': 30, Lima: 3, Medellín: 15 },
    aportan: ['Asistencia técnica', 'Cooperación financiera no reembolsable'],
    palancas: ['Metro y flota eléctrica con apoyo multilateral', 'Gestión de la demanda y movilidad activa'],
  },
  {
    id: 'iqair', nombre: 'World Air Quality Report', organizacion: 'IQAir', url: 'https://www.iqair.com/world-air-quality-report',
    dimension: 'Sostenibilidad', alcance: 'Ciudad', sectores: ['Ambiente', 'Movilidad'], inverso: true,
    mide: 'Concentración promedio anual de material particulado PM2,5. Un puesto cercano a 1 indica peor aire.', ciudades: 7800,
    serie: [['2022', 2950], ['2023', 3120], ['2024', 3290], ['2025', 3400], ['2026', 3310]],
    pares: { 'Ciudad de México': 2610, 'São Paulo': 3550, Santiago: 2380, 'Buenos Aires': 5120, Lima: 1720, Medellín: 3010 },
    aportan: ['Asistencia técnica', 'Donación en especie', 'Membresía o liderazgo en red de ciudades'],
    palancas: ['Monitoreo de calidad del aire con aliados', 'Electrificación del transporte público'],
  },
  {
    id: 'wbl', nombre: 'Women, Business and the Law', organizacion: 'Banco Mundial', url: 'https://wbl.worldbank.org/',
    dimension: 'Gobernanza e instituciones', alcance: 'País', sectores: ['Mujer', 'Desarrollo Económico, Industria y Turismo'],
    mide: 'Leyes y regulaciones que afectan las oportunidades económicas de las mujeres. Medición nacional (Colombia).', ciudades: 190,
    serie: [['2023', 64], ['2024', 61], ['2025', 58], ['2026', 55]],
    pares: { 'Ciudad de México': 49, 'São Paulo': 52, Santiago: 47, 'Buenos Aires': 60, Lima: 66, Medellín: null },
    aportan: ['Asistencia técnica', 'Intercambio de conocimiento y buenas prácticas', 'Cooperación financiera no reembolsable'],
    palancas: ['Mostrar el Sistema Distrital de Cuidado como referente', 'Cooperación con agencias en igualdad de género'],
  },
  {
    id: 'wjp', nombre: 'Rule of Law Index', organizacion: 'World Justice Project', url: 'https://worldjusticeproject.org/rule-of-law-index/',
    dimension: 'Gobernanza e instituciones', alcance: 'País', sectores: ['Gestión Jurídica', 'Seguridad, Convivencia y Justicia', 'Gobierno'],
    mide: 'Límites al poder, ausencia de corrupción, gobierno abierto, derechos, orden y seguridad, y justicia. Medición nacional (Colombia).', ciudades: 142,
    serie: [['2022', 91], ['2023', 94], ['2024', 94], ['2025', 92], ['2026', 90]],
    pares: { 'Ciudad de México': 118, 'São Paulo': 83, Santiago: 34, 'Buenos Aires': 66, Lima: 96, Medellín: null },
    aportan: ['Asistencia técnica', 'Intercambio de conocimiento y buenas prácticas'],
    palancas: ['Contratación pública transparente', 'Defensa jurídica y prevención del daño antijurídico con pares internacionales'],
  },
];

/** Último puesto y cambio frente a la edición anterior (positivo = mejora). */
export function tendencia(ix: Indice) {
  const s = ix.serie;
  const ult = s[s.length - 1][1];
  const prev = s.length > 1 ? s[s.length - 2][1] : ult;
  const mejora = ix.inverso ? ult - prev : prev - ult;
  return { ult, prev, mejora, anio: s[s.length - 1][0] };
}
