// Catálogos de referencia de GLOBO.
// Los valores de las listas (tipos de acción, colaboración, estados, ODS, objetivos del PDD…)
// replican los catálogos que usa GLOBO 1.0 según la matriz de cooperación.
// Los registros de interacciones son SINTÉTICOS (ver seed.ts).

export interface Pais {
  iso: string; // ISO 3166-1 numérico (coincide con world-atlas)
  nombre: string;
  region: string;
}

export const PAISES: Pais[] = [
  { iso: '840', nombre: 'Estados Unidos', region: 'América del Norte' },
  { iso: '124', nombre: 'Canadá', region: 'América del Norte' },
  { iso: '484', nombre: 'México', region: 'América Latina y el Caribe' },
  { iso: '188', nombre: 'Costa Rica', region: 'América Latina y el Caribe' },
  { iso: '591', nombre: 'Panamá', region: 'América Latina y el Caribe' },
  { iso: '320', nombre: 'Guatemala', region: 'América Latina y el Caribe' },
  { iso: '214', nombre: 'República Dominicana', region: 'América Latina y el Caribe' },
  { iso: '218', nombre: 'Ecuador', region: 'América Latina y el Caribe' },
  { iso: '604', nombre: 'Perú', region: 'América Latina y el Caribe' },
  { iso: '076', nombre: 'Brasil', region: 'América Latina y el Caribe' },
  { iso: '152', nombre: 'Chile', region: 'América Latina y el Caribe' },
  { iso: '032', nombre: 'Argentina', region: 'América Latina y el Caribe' },
  { iso: '858', nombre: 'Uruguay', region: 'América Latina y el Caribe' },
  { iso: '600', nombre: 'Paraguay', region: 'América Latina y el Caribe' },
  { iso: '068', nombre: 'Bolivia', region: 'América Latina y el Caribe' },
  { iso: '170', nombre: 'Colombia', region: 'América Latina y el Caribe' },
  { iso: '724', nombre: 'España', region: 'Europa' },
  { iso: '250', nombre: 'Francia', region: 'Europa' },
  { iso: '276', nombre: 'Alemania', region: 'Europa' },
  { iso: '826', nombre: 'Reino Unido', region: 'Europa' },
  { iso: '528', nombre: 'Países Bajos', region: 'Europa' },
  { iso: '380', nombre: 'Italia', region: 'Europa' },
  { iso: '620', nombre: 'Portugal', region: 'Europa' },
  { iso: '756', nombre: 'Suiza', region: 'Europa' },
  { iso: '752', nombre: 'Suecia', region: 'Europa' },
  { iso: '208', nombre: 'Dinamarca', region: 'Europa' },
  { iso: '056', nombre: 'Bélgica', region: 'Europa' },
  { iso: '203', nombre: 'Chequia', region: 'Europa' },
  { iso: '578', nombre: 'Noruega', region: 'Europa' },
  { iso: '392', nombre: 'Japón', region: 'Asia y Pacífico' },
  { iso: '410', nombre: 'Corea del Sur', region: 'Asia y Pacífico' },
  { iso: '156', nombre: 'China', region: 'Asia y Pacífico' },
  { iso: '356', nombre: 'India', region: 'Asia y Pacífico' },
  { iso: '036', nombre: 'Australia', region: 'Asia y Pacífico' },
  { iso: '784', nombre: 'Emiratos Árabes Unidos', region: 'Medio Oriente y África' },
  { iso: '792', nombre: 'Turquía', region: 'Medio Oriente y África' },
  { iso: '504', nombre: 'Marruecos', region: 'Medio Oriente y África' },
  { iso: '710', nombre: 'Sudáfrica', region: 'Medio Oriente y África' },
  { iso: '404', nombre: 'Kenia', region: 'Medio Oriente y África' },
];

export const MULTILATERAL = 'Organismo no estatal / multilateral';

export const NATURALEZAS = [
  'Red / organismo multilateral',
  'Gobierno nacional',
  'Gobierno local',
  'ESAL / ONG / fundación',
  'Empresa',
  'Academia',
] as const;
export type Naturaleza = (typeof NATURALEZAS)[number];

export interface Aliado {
  id: string;
  nombre: string;
  pais: string | null; // iso, null = organismo multilateral sin país
  naturaleza: Naturaleza;
}

// Organizaciones públicas reales usadas como aliados de referencia.
const A = (nombre: string, pais: string | null, naturaleza: Naturaleza): Omit<Aliado, 'id'> => ({ nombre, pais, naturaleza });
const ALIADOS_BASE = [
  A('BID Banco Interamericano de Desarrollo', null, 'Red / organismo multilateral'),
  A('Banco Mundial', null, 'Red / organismo multilateral'),
  A('CAF Banco de Desarrollo de América Latina', null, 'Red / organismo multilateral'),
  A('PNUD Programa de las Naciones Unidas para el Desarrollo', null, 'Red / organismo multilateral'),
  A('ONU-Hábitat', null, 'Red / organismo multilateral'),
  A('OIM Organización Internacional para las Migraciones', null, 'Red / organismo multilateral'),
  A('CEPAL Comisión Económica para América Latina y el Caribe', null, 'Red / organismo multilateral'),
  A('OEA Organización de los Estados Americanos', null, 'Red / organismo multilateral'),
  A('UNICEF', null, 'Red / organismo multilateral'),
  A('ONU Turismo', null, 'Red / organismo multilateral'),
  A('OPS Organización Panamericana de la Salud', null, 'Red / organismo multilateral'),
  A('Unión Europea', null, 'Red / organismo multilateral'),
  A('C40 Grupo de Liderazgo Climático', null, 'Red / organismo multilateral'),
  A('CGLU Ciudades y Gobiernos Locales Unidos', null, 'Red / organismo multilateral'),
  A('Metropolis Asociación Mundial de Grandes Metrópolis', null, 'Red / organismo multilateral'),
  A('UCCI Unión de Ciudades Capitales Iberoamericanas', null, 'Red / organismo multilateral'),
  A('CIDEU Centro Iberoamericano de Desarrollo Estratégico Urbano', null, 'Red / organismo multilateral'),
  A('ICLEI Gobiernos Locales por la Sostenibilidad', null, 'Red / organismo multilateral'),
  A('Mayors Migration Council', '840', 'ESAL / ONG / fundación'),
  A('Bloomberg Philanthropies', '840', 'ESAL / ONG / fundación'),
  A('Embajada de los Estados Unidos', '840', 'Gobierno nacional'),
  A('Fulbright Colombia', '840', 'Gobierno nacional'),
  A('Embajada de Canadá', '124', 'Gobierno nacional'),
  A('Ciudad de México', '484', 'Gobierno local'),
  A('Alcaldía de Querétaro', '484', 'Gobierno local'),
  A('Estado de Jalisco', '484', 'Gobierno local'),
  A('Embajada de México', '484', 'Gobierno nacional'),
  A('Alcaldía de Quito', '218', 'Gobierno local'),
  A('Municipalidad de Lima', '604', 'Gobierno local'),
  A('Prefeitura de São Paulo', '076', 'Gobierno local'),
  A('Ciudad de Recife', '076', 'Gobierno local'),
  A('Frente Nacional de Prefeitos', '076', 'Gobierno nacional'),
  A('Gobierno de la Ciudad de Buenos Aires', '032', 'Gobierno local'),
  A('Intendencia de Montevideo', '858', 'Gobierno local'),
  A('Municipalidad de Santiago', '152', 'Gobierno local'),
  A('Ayuntamiento de Madrid', '724', 'Gobierno local'),
  A('Ajuntament de Barcelona', '724', 'Gobierno local'),
  A('AECID Agencia Española de Cooperación', '724', 'Gobierno nacional'),
  A('SEGITTUR', '724', 'Gobierno nacional'),
  A('Embajada de España', '724', 'Gobierno nacional'),
  A('AFD Agencia Francesa de Desarrollo', '250', 'Gobierno nacional'),
  A('Ville de Paris', '250', 'Gobierno local'),
  A('GIZ Cooperación Alemana', '276', 'Gobierno nacional'),
  A('Fundación Konrad Adenauer', '276', 'ESAL / ONG / fundación'),
  A('British Council', '826', 'Gobierno nacional'),
  A('UK PACT', '826', 'Gobierno nacional'),
  A('Green Destinations', '528', 'ESAL / ONG / fundación'),
  A('Embajada del Reino de los Países Bajos', '528', 'Gobierno nacional'),
  A('Fundación Franz Weber', '756', 'ESAL / ONG / fundación'),
  A('COSUDE Agencia Suiza para el Desarrollo', '756', 'Gobierno nacional'),
  A('Embajada de Suecia', '752', 'Gobierno nacional'),
  A('Embajada de la República Checa', '203', 'Gobierno nacional'),
  A('JICA Agencia de Cooperación Internacional del Japón', '392', 'Gobierno nacional'),
  A('Embajada de Japón', '392', 'Gobierno nacional'),
  A('KOICA Agencia de Cooperación de Corea', '410', 'Gobierno nacional'),
  A('Gobierno Metropolitano de Seúl', '410', 'Gobierno local'),
  A('Korea Eximbank', '410', 'Empresa'),
  A('Ciudad de Guangzhou', '156', 'Gobierno local'),
  A('Embajada de China', '156', 'Gobierno nacional'),
  A('Embajada de India', '356', 'Gobierno nacional'),
  A('Universidad de Tianjin', '156', 'Academia'),
  A('Universidad de Melbourne', '036', 'Academia'),
  A('Expo City Dubai', '784', 'Empresa'),
  A('Ministerio de Relaciones Exteriores de Colombia', '170', 'Gobierno nacional'),
  A('APC Agencia Presidencial de Cooperación Internacional', '170', 'Gobierno nacional'),
  A('ProColombia', '170', 'Gobierno nacional'),
  A('Air Canada', '124', 'Empresa'),
  A('Expedia Group', '840', 'Empresa'),
  A('Tent Partnership for Refugees', '840', 'ESAL / ONG / fundación'),
  A('WWF Fondo Mundial para la Naturaleza', '756', 'ESAL / ONG / fundación'),
  A('Universidad de Barcelona', '724', 'Academia'),
  A('Sciences Po', '250', 'Academia'),
  A('Ciudad de Ciudad del Cabo', '710', 'Gobierno local'),
  A('Gobierno de la Ciudad de Nairobi', '404', 'Gobierno local'),
  A('Municipalidad de Estambul', '792', 'Gobierno local'),
  A('Municipio de Rabat', '504', 'Gobierno local'),
  A('Ciudad de Lisboa', '620', 'Gobierno local'),
  A('Comune di Milano', '380', 'Gobierno local'),
  A('Ciudad de Copenhague', '208', 'Gobierno local'),
  A('Embajada de Bélgica', '056', 'Gobierno nacional'),
  A('Embajada de Noruega', '578', 'Gobierno nacional'),
  A('Ciudad de Panamá', '591', 'Gobierno local'),
  A('Municipalidad de San José', '188', 'Gobierno local'),
  A('Municipalidad de Guatemala', '320', 'Gobierno local'),
  A('Ayuntamiento de Santo Domingo', '214', 'Gobierno local'),
  A('Gobierno Autónomo Municipal de La Paz', '068', 'Gobierno local'),
  A('Municipalidad de Asunción', '600', 'Gobierno local'),
  A('Universidad de Chile', '152', 'Academia'),
  // Nuevos actores de la tipología 2.0 (eventos, producciones e inversión). Los marcados «ficticia» no existen.
  A('ICCA Asociación Internacional de Congresos y Convenciones', null, 'Red / organismo multilateral'),
  A('Andes Norte Studios (productora ficticia)', '840', 'Empresa'),
  A('Lumen Films (productora ficticia)', '724', 'Empresa'),
  A('Nordtech Services (empresa ficticia)', '752', 'Empresa'),
  A('Kaito Mobility (empresa ficticia)', '392', 'Empresa'),
];

export const ALIADOS: Aliado[] = ALIADOS_BASE.map((a, i) => ({ ...a, id: `AL-${String(i + 1).padStart(3, '0')}` }));

export interface Entidad {
  id: string;
  nombre: string;
  sigla: string;
  sector: string;
}

const E = (sigla: string, nombre: string, sector: string) => ({ sigla, nombre, sector });
const ENTIDADES_BASE = [
  E('CDRI', 'Consejería Distrital de Relaciones Internacionales', 'Gestión Pública'),
  E('SG', 'Secretaría General de la Alcaldía Mayor de Bogotá', 'Gestión Pública'),
  E('IDT', 'Instituto Distrital de Turismo', 'Desarrollo Económico, Industria y Turismo'),
  E('SDDE', 'Secretaría Distrital de Desarrollo Económico', 'Desarrollo Económico, Industria y Turismo'),
  E('IPES', 'Instituto para la Economía Social', 'Desarrollo Económico, Industria y Turismo'),
  E('SED', 'Secretaría de Educación del Distrito', 'Educación'),
  E('UDFJC', 'Universidad Distrital Francisco José de Caldas', 'Educación'),
  E('SDS', 'Secretaría Distrital de Salud', 'Salud'),
  E('SDA', 'Secretaría Distrital de Ambiente', 'Ambiente'),
  E('IDPYBA', 'Instituto Distrital de Protección y Bienestar Animal', 'Ambiente'),
  E('JBB', 'Jardín Botánico de Bogotá', 'Ambiente'),
  E('SDM', 'Secretaría Distrital de Movilidad', 'Movilidad'),
  E('TM', 'TransMilenio S.A.', 'Movilidad'),
  E('EMB', 'Empresa Metro de Bogotá', 'Movilidad'),
  E('IDU', 'Instituto de Desarrollo Urbano', 'Movilidad'),
  E('SDHT', 'Secretaría Distrital del Hábitat', 'Hábitat'),
  E('RENOBO', 'Empresa de Renovación y Desarrollo Urbano', 'Hábitat'),
  E('SDP', 'Secretaría Distrital de Planeación', 'Planeación'),
  E('SDH', 'Secretaría Distrital de Hacienda', 'Hacienda'),
  E('SDG', 'Secretaría Distrital de Gobierno', 'Gobierno'),
  E('DADEP', 'Departamento Administrativo de la Defensoría del Espacio Público', 'Gobierno'),
  E('SDSCJ', 'Secretaría Distrital de Seguridad, Convivencia y Justicia', 'Seguridad, Convivencia y Justicia'),
  E('UAECOB', 'Unidad Administrativa Especial Cuerpo Oficial de Bomberos', 'Seguridad, Convivencia y Justicia'),
  E('SDMujer', 'Secretaría Distrital de la Mujer', 'Mujer'),
  E('SDIS', 'Secretaría Distrital de Integración Social', 'Integración Social'),
  E('SCRD', 'Secretaría Distrital de Cultura, Recreación y Deporte', 'Cultura, Recreación y Deporte'),
  E('IDRD', 'Instituto Distrital de Recreación y Deporte', 'Cultura, Recreación y Deporte'),
  E('IDPC', 'Instituto Distrital de Patrimonio Cultural', 'Cultura, Recreación y Deporte'),
  E('IDARTES', 'Instituto Distrital de las Artes', 'Cultura, Recreación y Deporte'),
  E('ACDVPR', 'Consejería Distrital de Paz, Víctimas y Reconciliación', 'Gestión Pública'),
  E('ATIC', 'Consejería Distrital de TIC', 'Gestión Pública'),
  E('IBO', 'Laboratorio de Innovación Pública de Bogotá', 'Gestión Pública'),
  E('IDIGER', 'Instituto Distrital de Gestión de Riesgos y Cambio Climático', 'Ambiente'),
  E('SDDR', 'Secretaría Distrital de Desarrollo Rural', 'Desarrollo Económico, Industria y Turismo'),
  E('IDPAC', 'Instituto Distrital de la Participación y Acción Comunal', 'Gobierno'),
  E('SJD', 'Secretaría Jurídica Distrital', 'Gestión Jurídica'),
];

/** Los 15 sectores administrativos del Distrito Capital. */
export const SECTORES = [
  'Gestión Pública', 'Gobierno', 'Hacienda', 'Planeación', 'Desarrollo Económico, Industria y Turismo', 'Educación', 'Salud',
  'Integración Social', 'Cultura, Recreación y Deporte', 'Ambiente', 'Movilidad', 'Hábitat', 'Mujer', 'Seguridad, Convivencia y Justicia', 'Gestión Jurídica',
] as const;

export const ENTIDADES: Entidad[] = ENTIDADES_BASE.map((e, i) => ({ ...e, id: `EN-${String(i + 1).padStart(2, '0')}` }));
/** Total oficial de entidades distritales que reportan a GLOBO (ficha del reto). */
export const TOTAL_ENTIDADES_DISTRITO = 61;

export { TIPOLOGIA, TIPOS_ACCION, TIPOS_COLABORACION, tiposDe, categoriaDe, EQUIVALENCIAS } from './tipologia';

export const TIPOS_INSTRUMENTO = [
  'Sin tipo de instrumento',
  'Memorando de entendimiento',
  'Convenio',
  'Carta o memorando de intención',
  'Acuerdo de hermanamiento',
  'Protocolo',
] as const;

/** Estado de la interacción (su avance en el tiempo). */
export const ESTADOS = ['Vigente', 'Terminado', 'Propuesta / aplicación / introducción', 'No aceptado'] as const;

export const FORMALIZACIONES = ['No es necesaria', 'Con formalización', 'En trámite', 'Sin formalización'] as const;

export const MONEDAS = [
  { codigo: 'COP', nombre: 'Peso colombiano', tasa: 1 },
  { codigo: 'USD', nombre: 'Dólar estadounidense', tasa: 4000 },
  { codigo: 'EUR', nombre: 'Euro', tasa: 4400 },
  { codigo: 'GBP', nombre: 'Libra esterlina', tasa: 5100 },
  { codigo: 'JPY', nombre: 'Yen japonés', tasa: 27 },
  { codigo: 'KRW', nombre: 'Won surcoreano', tasa: 3 },
] as const;

export const OBJETIVOS_PDD = [
  '1. Bogotá avanza en seguridad',
  '2. Bogotá confía en su bien-estar',
  '3. Bogotá confía en su potencial',
  '4. Bogotá ordena su territorio y avanza en su acción climática',
  '5. Bogotá confía en su gobierno',
] as const;

export const PROGRAMAS_PDD: Record<string, string[]> = {
  '1. Bogotá avanza en seguridad': [
    '1.02. Cero tolerancia a las violencias contra las mujeres y basadas en género',
    '1.03. Desmantelamiento de estructuras criminales con mejores capacidades tecnológicas',
    '1.06. Movilidad segura e inclusiva',
  ],
  '2. Bogotá confía en su bien-estar': [
    '2.09. Reducción de formas extremas de exclusión',
    '2.14. Bogotá deportiva, recreativa, artística, patrimonial e intercultural',
    '2.15. Bogotá protege todas las formas de vida',
  ],
  '3. Bogotá confía en su potencial': [
    '3.16. La educación como eje del potencial humano',
    '3.18. Ciencia, tecnología e innovación para desarrollar nuestro potencial',
    '3.22. Bogotá, una ciudad de puertas abiertas al mundo',
  ],
  '4. Bogotá ordena su territorio y avanza en su acción climática': [
    '4.23. Ordenamiento territorial sostenible, equilibrado y participativo',
    '4.24. Revitalización y renovación urbana y rural con inclusión',
    '4.25. Aumento de la resiliencia al cambio climático',
    '4.26. Movilidad sostenible',
  ],
  '5. Bogotá confía en su gobierno': [
    '5.35. Bogotá ciudad inteligente',
    '5.36. Innovación pública para la generación de confianza ciudadana',
  ],
};

export const ODS = [
  '1. Fin de la pobreza',
  '3. Salud y bienestar',
  '4. Educación de calidad',
  '5. Igualdad de género',
  '6. Agua limpia y saneamiento',
  '7. Energía asequible y no contaminante',
  '8. Trabajo decente y crecimiento económico',
  '9. Industria, innovación e infraestructura',
  '10. Reducción de las desigualdades',
  '11. Ciudades y comunidades sostenibles',
  '13. Acción por el clima',
  '16. Paz, justicia e instituciones sólidas',
  '17. Alianzas para lograr los objetivos',
] as const;

export const POLITICAS_PUBLICAS = [
  'No aplica',
  'Turismo',
  'Migrantes',
  'Bienestar animal',
  'Ciencia, tecnología e innovación',
  'Deporte, recreación, actividad física, parques y escenarios',
  'Educación',
  'Movilidad motorizada de cero y bajas emisiones',
  'Mujeres y equidad de género',
  'Bogotá territorio inteligente',
  'Acción climática',
  'Hábitat',
  'Servicio a la ciudadanía',
  'Cultura ciudadana',
  'Productividad, competitividad y desarrollo socioeconómico',
  'Convivencia y seguridad ciudadana',
  'Derechos humanos',
  'Transparencia',
] as const;

/** Flujo de aprobación de GLOBO: enlace registra → Consejería revisa → Administrador aprueba. */
export const FLUJO = {
  BORRADOR: 'En diligenciamiento',
  REVISION_CDRI: 'En revisión CDRI',
  REVISION_ADMIN: 'En revisión Admin',
  DEVUELTA: 'Devuelta con observaciones',
  APROBADA: 'Aprobada',
} as const;
export type EstadoFlujo = keyof typeof FLUJO;

export const paisPorIso = new Map(PAISES.map((p) => [p.iso, p]));
export const aliadoPorId = new Map(ALIADOS.map((a) => [a.id, a]));
export const entidadPorId = new Map(ENTIDADES.map((e) => [e.id, e]));
export const nombrePais = (iso: string | null) => (iso ? paisPorIso.get(iso)?.nombre ?? iso : MULTILATERAL);
