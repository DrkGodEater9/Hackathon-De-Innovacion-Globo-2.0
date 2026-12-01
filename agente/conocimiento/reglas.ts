// Reglas institucionales que aplica el agente Analista. El modelo NO las redacta: las lee de aquí.
// ⚠️ BORRADOR PARA EL PROTOTIPO: debe revisarlo la oficina jurídica antes de usarlo en producción.

export interface Regla {
  id: string;
  titulo: string;
  texto: string;
  fuentes: string[];
}

export const REGLAS: Regla[] = [
  {
    id: 'neutralidad_politica',
    titulo: 'Neutralidad política',
    texto:
      'Los servidores públicos no pueden tomar parte en las actividades de los partidos y movimientos políticos ni en las controversias políticas, salvo las excepciones que fija la ley. ' +
      'Por eso la Consejería no organiza ni promueve reuniones con candidatos o partidos que puedan leerse como apoyo a alguno. Si una actividad institucional involucra actores políticos, ' +
      'debe tener un objetivo técnico, invitar en igualdad de condiciones a todas las partes y quedar documentada. El asistente no opina sobre candidatos, partidos ni gobiernos.',
    fuentes: ['Constitución Política de Colombia, artículo 127'],
  },
  {
    id: 'periodo_electoral',
    titulo: 'Periodo electoral (Ley de Garantías)',
    texto:
      'La Ley 996 de 2005 (Ley de Garantías Electorales) impone restricciones a las entidades públicas en los meses previos a las elecciones, entre otras en contratación directa y en la celebración de ciertos convenios. ' +
      'Antes de agendar reuniones con actores políticos, firmar convenios o hacer anuncios en temporada electoral, se debe revisar el calendario electoral vigente y consultar a la oficina jurídica.',
    fuentes: ['Ley 996 de 2005', 'Calendario electoral de la Registraduría Nacional del Estado Civil'],
  },
  {
    id: 'debida_diligencia',
    titulo: 'Debida diligencia',
    texto:
      'Antes de iniciar una relación con una organización nueva se verifica: listas restrictivas nacionales e internacionales, noticias de riesgo reputacional, transparencia financiera, representante legal verificable ' +
      'y antecedentes con el Distrito. Una alerta grave implica no relacionarse; una alerta moderada implica revisar con la Consejería antes de conversar. En el prototipo la verificación de listas es SIMULADA.',
    fuentes: ['Semáforo de relacionamiento de GLOBO (reglas visibles en /app/relacionamiento)'],
  },
  {
    id: 'conflicto_interes',
    titulo: 'Conflicto de interés',
    texto:
      'Si la organización participa en una licitación o proceso de contratación abierto del Distrito, una reunión o un acuerdo puede verse como trato preferente: se recomienda posponerlo o hacerlo con acompañamiento jurídico. ' +
      'Las donaciones condicionadas a publicidad de marca o a beneficios comerciales requieren revisión previa.',
    fuentes: ['Lineamientos internos de la Consejería (por definir)'],
  },
  {
    id: 'beneficio_bogota',
    titulo: 'Criterios de beneficio para Bogotá',
    texto:
      'Una interacción es pertinente si: (1) se alinea con un objetivo del Plan de Desarrollo Distrital; (2) aporta a un proyecto estratégico de la ciudad (metro, flota eléctrica, Sistema de Cuidado, revitalización del centro, acción climática, destino de eventos); ' +
      '(3) contribuye a ODS o a índices internacionales donde Bogotá quiere mejorar; (4) trae recursos, conocimiento o visibilidad; (5) es sostenible y con un aliado confiable. ' +
      'Se analiza en tres niveles: Bogotá (efecto directo en la ciudad y sus entidades), nacional (relación con políticas y entidades del Gobierno nacional y con la Cancillería) e internacional (posicionamiento y relación con el país u organismo aliado, considerando su contexto geopolítico).',
    fuentes: ['Plan de Desarrollo Distrital', 'Proyectos estratégicos seguidos por el radar de GLOBO'],
  },
];
