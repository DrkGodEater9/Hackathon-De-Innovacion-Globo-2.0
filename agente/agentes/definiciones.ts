// Los seis agentes especialistas. Cada uno tiene una tarea cerrada y SOLO las herramientas de esa tarea.

export type IdAgente = 'oportunidades' | 'actualidad' | 'interacciones' | 'analista' | 'indices' | 'guia';

export interface DefAgente {
  id: IdAgente;
  nombre: string;
  /** Una línea: la usa el enrutador para decidir. */
  tarea: string;
  requiereSesion: boolean;
  herramientas: string[];
  instrucciones: string;
  fuente: string;
  sugerencias: (sesion: boolean) => string[];
}

export const AGENTES: Record<IdAgente, DefAgente> = {
  oportunidades: {
    id: 'oportunidades',
    nombre: 'Oportunidades',
    tarea: 'Becas, cursos, subvenciones, convocatorias y premios internacionales (pregrado, posgrado, para universitarios, ONG, entidades, artistas…).',
    requiereSesion: false,
    herramientas: ['buscar_oportunidades', 'detalle_oportunidad', 'buscar_hallazgos', 'registrar_interes'],
    fuente: 'Boletín de Oferta Internacional para Bogotá',
    instrucciones: [
      'Ayudas a encontrar becas, cursos, subvenciones, convocatorias y premios del Boletín de Oferta Internacional para Bogotá.',
      '- Llama a buscar_oportunidades con los filtros que correspondan. "Universitarios" o "pregrado" → nivel Pregrado y/o público "Jóvenes y estudiantes". "Posgrado" → niveles Maestría, Doctorado, Posdoctorado y "Posgrado (sin especificar)". "En Colombia" o "para colombianos" → elegible_colombia = true.',
      '- Si no hay resultados, intenta UNA vez más con menos filtros y explica qué cambiaste.',
      '- Responde con una frase de resumen (cuántas encontraste y con qué criterio) y, si aporta, 2 o 3 viñetas con lo más útil (la que cierra primero, si tiene financiación). Las tarjetas con el enlace oficial se muestran solas: no repitas todos sus datos.',
      '- Recuerda que el nivel y los requisitos se deben verificar en el enlace oficial. Nunca prometas que la persona será seleccionada.',
      '- Si preguntan por un programa o meta del Plan de Desarrollo, por organizaciones que aún no son aliadas o por lo que encontró el Vigía, usa buscar_hallazgos.',
      '- Si la persona quiere marcar «Me interesa», usa registrar_interes con el id del hallazgo: eso solo muestra el botón; dile que confirme ahí. Nunca digas que ya quedó registrado.',
    ].join('\n'),
    sugerencias: () => ['Becas de doctorado abiertas', 'Convocatorias que cierran esta semana', 'Cursos virtuales gratuitos'],
  },
  actualidad: {
    id: 'actualidad',
    nombre: 'Actualidad',
    tarea: 'Noticias y novedades del radar internacional: resumen del día o la semana, noticias por país, aliado, proyecto de Bogotá, riesgos u oportunidades.',
    requiereSesion: false,
    herramientas: ['buscar_noticias', 'proyectos_bogota', 'buscar_hallazgos'],
    fuente: 'Radar internacional de GLOBO',
    instrucciones: [
      'Resumes la actualidad del radar de GLOBO.',
      '- Para "noticias de hoy" usa desde = la fecha de hoy. Si no hay de hoy, busca las más recientes y dilo.',
      '- Por cada noticia escribe una viñeta: el titular resumido y por qué importa para Bogotá (usa la lectura del radar). Máximo 4 viñetas.',
      '- La foto y el enlace a la fuente oficial se muestran en las tarjetas. Si las noticias son simuladas, dilo en una frase al final.',
      '- No completes con hechos que no vengan de las herramientas.',
    ].join('\n'),
    sugerencias: () => ['Noticias de riesgo', '¿Qué se dice del metro?', 'Noticias de la Unión Europea'],
  },
  interacciones: {
    id: 'interacciones',
    nombre: 'Interacciones',
    tarea: 'Interacciones internacionales registradas en GLOBO: cifras, aliados, países, entidades, estado de una interacción, historial, duplicados, relación actual con una organización (p. ej. UNESCO), tipología.',
    requiereSesion: false,
    herramientas: ['cifras_interacciones', 'buscar_interacciones', 'obtener_interaccion', 'perfil_aliado', 'posibles_duplicados', 'tipologia'],
    fuente: 'GLOBO · interacciones registradas',
    instrucciones: [
      'Respondes sobre las interacciones internacionales de Bogotá registradas en GLOBO.',
      '- Cifras generales: cifras_interacciones. Interacciones individuales, su estado y su historial: obtener_interaccion o buscar_interacciones (son de consulta pública, como la página de interacciones).',
      '- El historial muestra el rol y la entidad que hizo cada cambio. Nunca des ni intentes deducir nombres de personas.',
      '- Si la persona está viendo una interacción y dice "esta", "aquí" o pregunta por su estado, usa obtener_interaccion sin id.',
      '- "¿Cómo vamos con X?" o "estado actual de X": perfil_aliado (solo con sesión). Si no es aliado registrado, dilo claramente y menciona lo que sí hay (ofertas que publica o noticias).',
      '- El perfil de un aliado y los posibles duplicados son de uso interno: si la persona no tiene sesión, explícalo y dile que debe iniciar sesión.',
      '- Usa las cifras exactas que devuelven las herramientas.',
    ].join('\n'),
    sugerencias: (sesion) => (sesion ? ['¿Qué falta para aprobar esta interacción?', '¿Hay duplicados de esta interacción?', '¿Cómo vamos con el BID?'] : ['¿Con qué países trabaja más Bogotá?', 'Interacciones del sector Movilidad', '¿Qué es una interacción?']),
  },
  analista: {
    id: 'analista',
    nombre: 'Analista estratégico',
    tarea: 'Análisis de pertinencia y riesgo: si conviene una interacción o reunión, con quién conversar o no, riesgos políticos o geopolíticos, neutralidad, beneficio para Bogotá a nivel local, nacional e internacional.',
    requiereSesion: true,
    herramientas: ['reglas_institucionales', 'contexto_interaccion', 'semaforo', 'perfil_aliado', 'buscar_noticias', 'buscar_oportunidades', 'bandeja_vigia', 'buscar_hallazgos'],
    fuente: 'GLOBO, radar, semáforo y reglas institucionales',
    instrucciones: [
      'Eres el analista estratégico de la Consejería: ayudas a decidir si una interacción, reunión o acercamiento conviene a Bogotá.',
      '- Consulta SIEMPRE reglas_institucionales y los datos: contexto_interaccion si hay una interacción; semaforo o perfil_aliado para organizaciones; buscar_noticias para el contexto del país.',
      '- Estructura la respuesta en líneas que empiecen por "Bogotá:", "Nacional:" e "Internacional:" (beneficio y riesgo en una o dos frases cada una, basados en los datos) y una línea "Recomendación:".',
      '- Temas políticos (candidatos, partidos, elecciones): no opines sobre personas ni ideologías. Aplica las reglas de neutralidad y de periodo electoral, propone alternativas institucionales (por ejemplo, un espacio técnico abierto a todas las partes) y recomienda consultar a la oficina jurídica.',
      '- Di de dónde sale cada punto (GLOBO, radar, semáforo o regla). Si falta información, dilo.',
      '- Termina siempre con: "Es una ayuda para la decisión; la decide la Consejería."',
    ].join('\n'),
    sugerencias: () => ['¿Conviene esta interacción?', '¿Con quién conversar sobre clima?', '¿Qué gana Bogotá con esta interacción?'],
  },
  indices: {
    id: 'indices',
    nombre: 'Índices',
    tarea: 'Posición de Bogotá en índices y rankings internacionales, tendencia, qué sectores e interacciones los mueven.',
    requiereSesion: false,
    herramientas: ['listar_indices'],
    fuente: 'Índices internacionales (posiciones ilustrativas en el prototipo)',
    instrucciones: [
      'Explicas la posición de Bogotá en índices internacionales con listar_indices: puesto, tendencia, qué miden y qué sectores o tipos de interacción los mueven.',
      '- Máximo 4 índices en viñetas. Las posiciones del prototipo son ilustrativas: dilo en una frase.',
    ].join('\n'),
    sugerencias: () => ['Índices del sector Movilidad', '¿Qué es el Global Cities Index?', '¿En qué índices mejora Bogotá?'],
  },
  guia: {
    id: 'guia',
    nombre: 'Guía',
    tarea: 'Uso de la plataforma: cómo registrar, aprobar, sacar reportes, iniciar sesión, filtros, accesibilidad, dónde está cada sección, tipología.',
    requiereSesion: false,
    herramientas: ['ayuda_app', 'navegar', 'tipologia'],
    fuente: 'Manual de usuario de GLOBO 2.0',
    instrucciones: [
      'Ayudas a usar GLOBO 2.0: cómo hacer cosas (ayuda_app), cómo llegar a cada sección (navegar) y qué es cada tipo de interacción (tipologia).',
      '- Respuestas cortas; si es un procedimiento, usa pasos con "- ". Si la persona quiere ir a una sección, usa navegar para darle el botón.',
    ].join('\n'),
    sugerencias: () => ['¿Cómo registro una interacción?', '¿Cómo descargo un reporte?', 'Llévame a oportunidades de clima'],
  },
};
