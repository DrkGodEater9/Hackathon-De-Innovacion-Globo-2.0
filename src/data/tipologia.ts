/* ---------- Tipología de interacciones (propuesta GLOBO 2.0) ----------
 * Recomendación de los expertos: revisar la tipología y registrar no solo cooperación,
 * sino cualquier actividad internacional de Bogotá: anuncios, eventos, producciones,
 * inversión y presencia en redes. Dos niveles: categoría → tipo de interacción.
 * Cada tipo tiene una definición para que las 61 entidades registren con el mismo criterio.
 */
export interface TipoInteraccion {
  nombre: string;
  definicion: string;
  ejemplo: string;
}
export interface Categoria {
  nombre: string;
  descripcion: string;
  color: string;
  tipos: TipoInteraccion[];
}

const T = (nombre: string, definicion: string, ejemplo: string): TipoInteraccion => ({ nombre, definicion, ejemplo });

export const TIPOLOGIA: Categoria[] = [
  {
    nombre: 'Cooperación internacional',
    descripcion: 'Bogotá recibe u ofrece recursos, conocimiento o capacidades con un aliado internacional.',
    color: '#0b5d82',
    tipos: [
      T('Asistencia técnica', 'Un aliado aporta expertos o estudios para resolver un problema concreto de una entidad.', 'Estudio de prefactibilidad financiado por una agencia de cooperación.'),
      T('Cooperación financiera no reembolsable', 'Recursos en dinero que no se devuelven: donaciones, subvenciones o fondos ganados en convocatoria.', 'Subvención de un fondo climático para un piloto de reverdecimiento.'),
      T('Intercambio de conocimiento y buenas prácticas', 'Transferencia de experiencias entre pares, en ambas direcciones, sin recursos de por medio.', 'Mesa técnica con otra capital sobre sistemas de cuidado.'),
      T('Formación, becas y capacitación', 'Cursos, becas o pasantías para servidores o ciudadanía con un aliado internacional.', 'Cupos en un curso internacional de gestión del riesgo.'),
      T('Cooperación Sur-Sur y triangular', 'Bogotá comparte su experiencia con otra ciudad del Sur Global, a veces con un tercer financiador.', 'Bogotá asesora a una ciudad centroamericana en BRT con apoyo de un banco multilateral.'),
      T('Donación en especie', 'Bienes o equipos entregados sin costo.', 'Equipos de monitoreo de calidad del aire.'),
    ],
  },
  {
    nombre: 'Diplomacia de ciudad y posicionamiento',
    descripcion: 'Acciones que construyen la presencia, la voz y la reputación de Bogotá en el mundo.',
    color: '#c8102e',
    tipos: [
      T('Participación en evento internacional', 'Una entidad interviene como ponente, delegada o expositora en un evento fuera de Bogotá o virtual.', 'Panel de la Alcaldía en un foro urbano mundial.'),
      T('Visita oficial recibida', 'Delegación extranjera que llega a Bogotá en agenda oficial.', 'Visita de una alcaldía extranjera para conocer TransMiCable.'),
      T('Misión oficial al exterior', 'Delegación del Distrito que viaja con una agenda y objetivos definidos.', 'Misión técnica de movilidad eléctrica a Asia.'),
      T('Membresía o liderazgo en red de ciudades', 'Ingreso, renovación o cargo de Bogotá en una red internacional.', 'Vicepresidencia regional de una red de ciudades.'),
      T('Premio o reconocimiento', 'Postulación o distinción internacional recibida por Bogotá o una entidad.', 'Premio internacional a una política de movilidad.'),
      T('Vocería, publicación o ranking', 'Bogotá aparece como caso, autora o posición en publicaciones e índices internacionales.', 'Inclusión como caso de estudio en un informe de un organismo multilateral.'),
    ],
  },
  {
    nombre: 'Eventos y producciones internacionales en Bogotá',
    descripcion: 'Actividad internacional que ocurre en la ciudad y la posiciona como destino.',
    color: '#7a4d00',
    tipos: [
      T('Congreso o evento de negocios (MICE)', 'Congreso, convención o reunión internacional realizada en Bogotá.', 'Congreso mundial de una asociación científica con sede en Bogotá.'),
      T('Evento cultural o festival', 'Festival, temporada o muestra con participación internacional.', 'Festival de teatro con compañías de 20 países.'),
      T('Evento deportivo', 'Competencia o evento deportivo internacional en la ciudad.', 'Etapa de un circuito internacional de ciclismo.'),
      T('Producción audiovisual (rodaje)', 'Película, serie o publicidad extranjera filmada en Bogotá.', 'Rodaje de una serie de una plataforma internacional.'),
      T('Feria o exposición', 'Feria comercial, de turismo o de industria con expositores internacionales.', 'Feria internacional del libro con país invitado.'),
    ],
  },
  {
    nombre: 'Inversión, comercio y turismo',
    descripcion: 'Relacionamiento con impacto económico directo para la ciudad.',
    color: '#17663a',
    tipos: [
      T('Anuncio de inversión extranjera', 'Empresa extranjera que anuncia instalación o ampliación de operaciones en Bogotá.', 'Centro de servicios tecnológicos que abre sede en la ciudad.'),
      T('Misión comercial o rueda de negocios', 'Encuentro para generar negocios entre empresas de Bogotá y del exterior.', 'Rueda de negocios de industrias creativas.'),
      T('Promoción turística de destino', 'Campañas y acciones para atraer visitantes internacionales.', 'Campaña de destino en una feria de turismo europea.'),
      T('Conectividad aérea', 'Nuevas rutas o frecuencias que conectan a Bogotá con el mundo.', 'Nueva ruta directa a una capital asiática.'),
    ],
  },
  {
    nombre: 'Cooperación Col-Col',
    descripcion: 'Relacionamiento con ciudades, regiones y entidades de Colombia con alcance internacional.',
    color: '#3f4655',
    tipos: [
      T('Intercambio con ciudad o región colombiana', 'Transferencia de experiencias con otro territorio del país.', 'Bogotá comparte su modelo de cuidado con otra capital departamental.'),
      T('Articulación con entidad nacional', 'Gestión conjunta con Cancillería, APC u otra entidad nacional frente a un aliado internacional.', 'Postulación conjunta con APC a una convocatoria de cooperación.'),
    ],
  },
];

export const TIPOS_ACCION = TIPOLOGIA.map((c) => c.nombre);
export const TIPOS_COLABORACION = TIPOLOGIA.flatMap((c) => c.tipos.map((t) => t.nombre));
export const tiposDe = (categoria: string) => TIPOLOGIA.find((c) => c.nombre === categoria)?.tipos.map((t) => t.nombre) ?? [];
export const categoriaDe = (tipo: string) => TIPOLOGIA.find((c) => c.tipos.some((t) => t.nombre === tipo));

/** Equivalencias de GLOBO 1.0 → GLOBO 2.0, para migrar el histórico. */
export const EQUIVALENCIAS: { anterior: string; nuevo: string; nota: string }[] = [
  { anterior: 'Evento / campaña', nuevo: 'Participación en evento internacional · Evento cultural o festival · Congreso o evento de negocios (MICE)', nota: 'Se separa según dónde ocurre: fuera de Bogotá o en la ciudad.' },
  { anterior: 'Alianza', nuevo: 'Se registra por lo que produce (asistencia, intercambio, membresía…)', nota: 'La alianza pasa a ser el instrumento, no el tipo de interacción.' },
  { anterior: 'Buenas prácticas e intercambio de conocimiento', nuevo: 'Intercambio de conocimiento y buenas prácticas', nota: 'Sin cambio.' },
  { anterior: 'Curso / capacitación', nuevo: 'Formación, becas y capacitación', nota: 'Incluye becas y pasantías.' },
  { anterior: 'Convenio de cooperación', nuevo: 'Según su objeto; el convenio queda en «Tipo de instrumento»', nota: 'Evitaba confundir el tipo con el instrumento.' },
  { anterior: 'Asistencia técnica', nuevo: 'Asistencia técnica', nota: 'Sin cambio.' },
  { anterior: 'Premio', nuevo: 'Premio o reconocimiento', nota: 'Incluye postulaciones.' },
  { anterior: 'Publicación', nuevo: 'Vocería, publicación o ranking', nota: 'Suma presencia en índices internacionales.' },
  { anterior: 'Donación', nuevo: 'Cooperación financiera no reembolsable · Donación en especie', nota: 'Se distingue dinero de bienes.' },
  { anterior: 'Visita oficial', nuevo: 'Visita oficial recibida · Misión oficial al exterior', nota: 'Se distingue el sentido del viaje.' },
  { anterior: 'Misión (tipo de acción)', nuevo: 'Misión oficial al exterior', nota: 'Deja de ser una categoría y pasa a ser un tipo.' },
  { anterior: '—', nuevo: 'Producción audiovisual · Evento deportivo · Feria · Inversión · Conectividad aérea', nota: 'Nuevos: actividad internacional que GLOBO 1.0 no registraba.' },
];
