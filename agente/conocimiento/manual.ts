// Manual breve de GLOBO 2.0 para el agente Guía (resumen del manual de usuario y del README).

export interface TemaManual {
  id: string;
  titulo: string;
  claves: string[];
  texto: string;
  enlace?: { label: string; to: string };
}

export const MANUAL: TemaManual[] = [
  {
    id: 'sesion', titulo: 'Iniciar sesión', claves: ['sesion', 'ingresar', 'login', 'contrasena', 'usuario', 'documento'],
    texto: 'Se ingresa con tipo y número de documento y contraseña. Hay dos perfiles. El funcionario registra las interacciones de su entidad, las edita mientras estén en borrador o devueltas, las envía a revisión y saca reportes. El administrador, además, revisa (devuelve con observaciones o valida), aprueba y gestiona catálogos, usuarios y el Vigía. En el prototipo las dos cuentas son de demostración.',
    enlace: { label: 'Iniciar sesión', to: '/ingresar' },
  },
  {
    id: 'registrar', titulo: 'Registrar una interacción', claves: ['registrar', 'crear', 'nueva', 'formulario', 'diligenciar', 'borrador'],
    texto: 'Con sesión, usa «Nueva interacción». El formulario tiene 5 secciones: Información, Aliados internacionales, Entidades distritales, Impacto y Avance. Valida en línea, muestra el progreso, avisa de posibles duplicados y permite guardar borrador.',
    enlace: { label: 'Nueva interacción', to: '/app/interacciones/nueva' },
  },
  {
    id: 'flujo', titulo: 'Flujo de aprobación', claves: ['flujo', 'aprobar', 'revision', 'devolver', 'enviar', 'validar', 'estado'],
    texto: 'Una interacción avanza así: en diligenciamiento → revisión de la Consejería (CDRI) → revisión del administrador → aprobada. En cada revisión se puede devolver con observaciones (el comentario es obligatorio). Todo queda en el historial con fecha y autor.',
  },
  {
    id: 'reportes', titulo: 'Reportes', claves: ['reporte', 'excel', 'csv', 'descargar', 'exportar'],
    texto: 'En Reportes se elige rango de fechas, estado y entidad, se ve una vista previa y se descarga un CSV para Excel con las columnas de la matriz de GLOBO. Hay reportes frecuentes listos.',
    enlace: { label: 'Abrir reportes', to: '/app/reportes' },
  },
  {
    id: 'filtros', titulo: 'Filtros', claves: ['filtro', 'filtrar', 'buscar', 'panel'],
    texto: 'Los filtros están en el panel izquierdo, con grupos plegables, conteo por opción y buscador. Los filtros aplicados aparecen como chips y se pueden quitar con «Limpiar todo». Viven en la dirección de la página, así que se pueden compartir.',
  },
  {
    id: 'oportunidades', titulo: 'Oportunidades', claves: ['oportunidad', 'beca', 'convocatoria', 'boletin'],
    texto: 'Muestra las ofertas del Boletín de Oferta Internacional para Bogotá con su estado (abierta, por cerrar, cerrada), nivel educativo, quién puede aplicar, tema y financiación. Cada oferta enlaza a su publicación oficial.',
    enlace: { label: 'Abrir Oportunidades', to: '/oportunidades' },
  },
  {
    id: 'actualidad', titulo: 'Actualidad', claves: ['noticia', 'actualidad', 'radar'],
    texto: 'El radar muestra noticias por ámbito y señal (oportunidad, riesgo, seguimiento), cada una con su lectura para Bogotá. En el prototipo el contenido es simulado.',
    enlace: { label: 'Abrir Actualidad', to: '/actualidad' },
  },
  {
    id: 'indices', titulo: 'Índices internacionales', claves: ['indice', 'ranking'],
    texto: 'Muestra los índices internacionales que siguen los 15 sectores del Distrito, la tendencia de Bogotá y los tipos de interacción que aportan. Las posiciones del prototipo son ilustrativas.',
    enlace: { label: 'Abrir Índices', to: '/indices' },
  },
  {
    id: 'semaforo', titulo: '¿Con quién conversar?', claves: ['semaforo', 'relacionamiento', 'conversar', 'priorizar'],
    texto: 'Con sesión, el semáforo clasifica organizaciones en Priorizar, Mantener, Reactivar, Explorar, Precaución y No relacionar, con reglas visibles y razones. Es una ayuda: la decisión es de la Consejería.',
    enlace: { label: 'Abrir el semáforo', to: '/app/relacionamiento' },
  },
  {
    id: 'accesibilidad', titulo: 'Accesibilidad', claves: ['accesibilidad', 'letra', 'texto', 'contraste', 'voz', 'teclado'],
    texto: 'En la barra GOV.CO se ajusta el tamaño del texto (A−, A, A+) y el alto contraste. Todo se puede usar con teclado y el asistente lee las respuestas en voz alta con «Escuchar».',
  },
  {
    id: 'catalogos', titulo: 'Catálogos y usuarios', claves: ['catalogo', 'usuarios', 'roles', 'entidades', 'monedas', 'restablecer'],
    texto: 'En Catálogos y usuarios se gestionan usuarios, roles, entidades, aliados, países y monedas. Ahí también se restablecen los datos de demostración.',
    enlace: { label: 'Abrir catálogos', to: '/app/administracion' },
  },
  {
    id: 'manual', titulo: 'Manual de usuario', claves: ['manual', 'pdf', 'imprimir', 'guia'],
    texto: 'El manual de usuario está en línea y se puede imprimir como PDF.',
    enlace: { label: 'Abrir el manual', to: '/app/manual' },
  },
];
