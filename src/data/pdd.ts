// Taxonomía del Plan Distrital de Desarrollo 2024-2027 «Bogotá camina segura» (Acuerdo 927 de 2024, arts. 5 a 16).
// Lista cerrada que comparten la página y el agente (Vigía internacional): el clasificador solo puede elegir códigos de aquí.
// Las palabras clave (español e inglés) sirven para el prefiltro barato, antes de gastar IA.
// VERIFICAR con la Consejería: nombres y sectores líderes se tomaron del plan de trabajo del equipo.

export interface ObjetivoPDD { codigo: number; nombre: string }
export interface ProgramaPDD {
  codigo: number;
  objetivo: number;
  nombre: string;
  sectores: string[];
  /** Palabras para el prefiltro, en minúsculas y sin tildes (se comparan con texto normalizado). */
  claves: string[];
  /** Temas de cooperación típicos (para la lectura y el chat). */
  temas: string[];
}

export const OBJETIVOS: ObjetivoPDD[] = [
  { codigo: 1, nombre: 'Bogotá avanza en seguridad' },
  { codigo: 2, nombre: 'Bogotá confía en su bien-estar' },
  { codigo: 3, nombre: 'Bogotá confía en su potencial' },
  { codigo: 4, nombre: 'Bogotá ordena su territorio y avanza en su acción climática' },
  { codigo: 5, nombre: 'Bogotá confía en su gobierno' },
];

const P = (codigo: number, objetivo: number, nombre: string, sectores: string[], claves: string[], temas: string[]): ProgramaPDD => ({ codigo, objetivo, nombre, sectores, claves, temas });

export const PROGRAMAS: ProgramaPDD[] = [
  // 1. Seguridad
  P(1, 1, 'Diálogo social y cultura ciudadana', ['Gobierno', 'Cultura, Recreación y Deporte'], ['cultura ciudadana', 'dialogo social', 'convivencia', 'civic culture', 'social dialogue'], ['cultura ciudadana', 'resolución de conflictos']),
  P(2, 1, 'Cero tolerancia a las violencias contra las mujeres y basadas en género', ['Mujer'], ['violencia contra las mujeres', 'violencia de genero', 'violencias basadas en genero', 'gender-based violence', 'violence against women', 'femicid', 'safe cities for women'], ['prevención de violencias', 'ciudades seguras para las mujeres']),
  P(3, 1, 'Desmantelamiento de estructuras criminales con mejores capacidades tecnológicas', ['Seguridad, Convivencia y Justicia'], ['crimen organizado', 'estructuras criminales', 'organized crime', 'unodc', 'trafico', 'trafficking', 'lavado de activos'], ['seguridad', 'crimen organizado', 'tecnología para la seguridad']),
  P(4, 1, 'Servicios centrados en la justicia', ['Seguridad, Convivencia y Justicia', 'Gestión Jurídica'], ['acceso a la justicia', 'justicia', 'access to justice', 'rule of law', 'estado de derecho'], ['justicia', 'derechos']),
  P(5, 1, 'Espacio público seguro e inclusivo', ['Gobierno', 'Seguridad, Convivencia y Justicia'], ['espacio publico', 'public space', 'parques seguros', 'safer cities'], ['espacio público', 'prevención situacional']),
  P(6, 1, 'Movilidad segura e inclusiva', ['Movilidad'], ['seguridad vial', 'road safety', 'vision zero', 'siniestros viales', 'peatones'], ['seguridad vial']),
  // 2. Bien-estar
  P(7, 2, 'Menos pobreza', ['Integración Social', 'Hacienda'], ['pobreza', 'poverty', 'inclusive growth', 'crecimiento inclusivo', 'transferencias'], ['pobreza', 'inclusión económica']),
  P(8, 2, 'Erradicación del hambre', ['Integración Social'], ['hambre', 'hunger', 'seguridad alimentaria', 'food security', 'nutricion', 'nutrition'], ['seguridad alimentaria']),
  P(9, 2, 'Reducción de formas extremas de exclusión', ['Integración Social'], ['migrant', 'refugiad', 'refugee', 'habitante de calle', 'homeless', 'exclusion', 'integracion de migrantes'], ['migración', 'inclusión social']),
  P(10, 2, 'Salud pública integrada', ['Salud'], ['salud publica', 'public health', 'pandemi', 'epidemi', 'vigilancia epidemiologica', 'preparedness', 'vacuna', 'vaccin'], ['salud pública', 'preparación ante pandemias']),
  P(11, 2, 'Salud con calidad y en el territorio', ['Salud'], ['atencion primaria', 'primary health care', 'hospital', 'salud mental', 'mental health', 'telemedicin'], ['atención primaria', 'salud mental']),
  P(12, 2, 'Bogotá cuida a su gente', ['Mujer', 'Integración Social'], ['sistema de cuidado', 'cuidado', 'care economy', 'care system', 'economia del cuidado', 'cuidadoras'], ['sistema de cuidado']),
  P(13, 2, 'Territorio de paz y reconciliación', ['Gestión Pública'], ['paz', 'reconciliacion', 'peacebuilding', 'victimas', 'victims', 'reconciliation'], ['construcción de paz', 'víctimas']),
  P(14, 2, 'Bogotá deportiva, recreativa, artística, patrimonial e intercultural', ['Cultura, Recreación y Deporte'], ['cultura', 'arte', 'artist', 'patrimonio', 'heritage', 'festival', 'deporte', 'sport', 'residencia artistica', 'residency', 'creative cities', 'ciudades creativas', 'museo'], ['cultura', 'patrimonio', 'deporte', 'residencias artísticas']),
  P(15, 2, 'Bogotá protege todas las formas de vida', ['Ambiente'], ['bienestar animal', 'animal welfare', 'proteccion animal', 'fauna'], ['bienestar animal']),
  // 3. Potencial
  P(16, 3, 'La educación como eje del potencial humano', ['Educación'], ['educacion', 'education', 'colegio', 'school', 'bilinguismo', 'bilingual', 'ingles', 'english', 'docentes', 'teachers', 'primera infancia', 'early childhood', 'beca', 'scholarship'], ['bilingüismo', 'formación docente', 'primera infancia']),
  P(17, 3, 'Formación para el trabajo', ['Desarrollo Económico, Industria y Turismo', 'Educación'], ['formacion para el trabajo', 'vocational', 'empleabilidad', 'employability', 'skills', 'habilidades', 'posmedia'], ['empleabilidad', 'educación posmedia']),
  P(18, 3, 'Ciencia, tecnología e innovación para desarrollar nuestro potencial', ['Gestión Pública', 'Educación'], ['ciencia', 'science', 'investigacion', 'research', 'innovacion', 'innovation', 'tecnologia', 'technology', 'ctei', 'campus'], ['ciencia y tecnología', 'investigación']),
  P(19, 3, 'Desarrollo empresarial, productividad y empleo', ['Desarrollo Económico, Industria y Turismo'], ['empresas', 'pyme', 'sme', 'exportacion', 'export', 'inversion extranjera', 'foreign investment', 'internacionalizacion de empresas', 'productividad', 'empleo', 'jobs'], ['internacionalización de empresas', 'inversión']),
  P(20, 3, 'Emprendimiento', ['Desarrollo Económico, Industria y Turismo'], ['emprendimiento', 'entrepreneur', 'startup', 'aceleracion', 'accelerator', 'incubadora'], ['emprendimiento']),
  P(21, 3, 'Bogotá Ciudad Portuaria', ['Desarrollo Económico, Industria y Turismo'], ['logistica', 'logistics', 'puerto seco', 'dry port', 'carga', 'freight'], ['logística']),
  P(22, 3, 'Bogotá, una ciudad de puertas abiertas al mundo', ['Gestión Pública', 'Desarrollo Económico, Industria y Turismo', 'Cultura, Recreación y Deporte'],
    ['cooperacion internacional', 'international cooperation', 'red de ciudades', 'city network', 'cities network', 'hermanamiento', 'sister city', 'buenas practicas', 'good practices', 'best practices', 'sur-sur', 'south-south', 'triangular', 'congreso', 'congress', 'cumbre', 'summit', 'premio', 'award', 'prize', 'turismo', 'tourism', 'diplomacia de ciudad', 'city diplomacy', 'call for cities', 'llamado a ciudades', 'mayors'],
    ['cooperación no reembolsable', 'redes de ciudades', 'eventos internacionales', 'premios', 'Bogotá oferente de buenas prácticas']),
  // 4. Territorio y clima
  P(23, 4, 'Ordenamiento territorial sostenible, equilibrado y participativo', ['Planeación'], ['ordenamiento territorial', 'urban planning', 'planificacion urbana', 'land use', 'uso del suelo'], ['planeación urbana']),
  P(24, 4, 'Revitalización y renovación urbana y rural con inclusión', ['Hábitat'], ['renovacion urbana', 'urban regeneration', 'revitalizacion', 'centro historico', 'historic centre', 'urban renewal'], ['renovación urbana', 'centros históricos']),
  P(25, 4, 'Aumento de la resiliencia al cambio climático', ['Ambiente'], ['adaptacion', 'adaptation', 'resiliencia', 'resilience', 'cambio climatico', 'climate change', 'biodiversidad', 'biodiversity', 'soluciones basadas en la naturaleza', 'nature-based', 'ecosystem', 'ecosistemas', 'rio bogota', 'humedales', 'wetlands'], ['adaptación climática', 'soluciones basadas en la naturaleza', 'río Bogotá']),
  P(26, 4, 'Movilidad sostenible', ['Movilidad'], ['metro', 'brt', 'transmilenio', 'electromovilidad', 'electromobility', 'e-bus', 'buses electricos', 'electric bus', 'cycling', 'bicicleta', 'cable', 'transporte publico', 'public transport', 'transit-oriented', 'regiotram'], ['metro', 'buses eléctricos', 'movilidad activa']),
  P(27, 4, 'Gestión del riesgo de desastres', ['Ambiente'], ['gestion del riesgo', 'disaster risk', 'riesgo de desastres', 'drr', 'emergencias', 'early warning', 'alerta temprana', 'inundacion', 'flood'], ['gestión del riesgo']),
  P(28, 4, 'Reducción de emisiones', ['Ambiente', 'Movilidad'], ['emisiones', 'emissions', 'calidad del aire', 'air quality', 'carbono', 'carbon', 'net zero', 'mitigacion', 'mitigation', 'descarbonizacion', 'decarbon'], ['calidad del aire', 'mitigación']),
  P(29, 4, 'Servicios públicos', ['Hábitat'], ['residuos', 'waste', 'reciclaje', 'recycling', 'agua', 'water', 'saneamiento', 'sanitation', 'energia', 'energy', 'economia circular', 'circular economy'], ['residuos', 'agua', 'economía circular']),
  P(30, 4, 'Hábitat digno', ['Hábitat'], ['mejoramiento de barrios', 'informal settlements', 'asentamientos', 'slum upgrading', 'habitat'], ['mejoramiento integral de barrios']),
  P(31, 4, 'Vivienda', ['Hábitat'], ['vivienda', 'housing', 'vivienda social', 'affordable housing'], ['vivienda social']),
  // 5. Gobierno
  P(32, 5, 'Gobierno abierto', ['Gestión Pública', 'Gobierno'], ['gobierno abierto', 'open government', 'transparencia', 'transparency', 'datos abiertos', 'open data', 'participacion ciudadana', 'participation', 'anticorrupcion', 'anti-corruption'], ['gobierno abierto', 'datos abiertos', 'transparencia']),
  P(33, 5, 'Fortalecimiento institucional', ['Gestión Pública', 'Gestión Jurídica'], ['fortalecimiento institucional', 'capacity building', 'institutional strengthening', 'gobernanza', 'governance', 'gestion publica'], ['fortalecimiento institucional']),
  P(34, 5, 'Talento humano', ['Gestión Pública'], ['servidores publicos', 'civil servants', 'talento humano', 'public servants', 'fellowship for public'], ['formación de servidores']),
  P(35, 5, 'Bogotá ciudad inteligente', ['Gestión Pública'], ['ciudad inteligente', 'smart city', 'transformacion digital', 'digital transformation', 'inteligencia artificial', 'artificial intelligence', 'govtech', 'conectividad'], ['ciudad inteligente', 'transformación digital']),
  P(36, 5, 'Innovación pública para la generación de confianza ciudadana', ['Gestión Pública'], ['innovacion publica', 'public innovation', 'laboratorio de innovacion', 'innovation lab', 'mayors challenge', 'confianza'], ['innovación pública']),
  P(37, 5, 'Confianza con la región', ['Planeación'], ['region metropolitana', 'metropolitan region', 'integracion regional', 'regional integration', 'cundinamarca'], ['integración regional']),
  P(38, 5, 'Gestión eficiente de ingresos y gastos', ['Hacienda'], ['finanzas publicas', 'public finance', 'impuestos', 'tax', 'bonos verdes', 'green bonds', 'credito', 'financiamiento municipal', 'municipal finance'], ['finanzas públicas', 'financiamiento municipal']),
];

export const programaPorCodigo = new Map(PROGRAMAS.map((p) => [p.codigo, p]));
export const objetivoPorCodigo = new Map(OBJETIVOS.map((o) => [o.codigo, o]));

/** Etiqueta con el formato del catálogo de GLOBO: «4.26. Movilidad sostenible». */
export const etiquetaPrograma = (p: ProgramaPDD) => `${p.objetivo}.${String(p.codigo).padStart(2, '0')}. ${p.nombre}`;
export const etiquetaObjetivo = (o: ObjetivoPDD) => `${o.codigo}. ${o.nombre}`;

/** Proyectos que sigue el radar (src/data/radar.ts) → programas del plan. */
export const PROGRAMAS_DE_PROYECTO: Record<string, number[]> = {
  metro: [26], electrica: [26, 28], cuidado: [12], centro: [24], clima: [25, 28], destino: [22, 19],
};
